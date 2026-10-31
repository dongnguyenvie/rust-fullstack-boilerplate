package app

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/url"
	"strconv"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"

	"api/common/clock"
	"api/component/audit"
	auditmemory "api/component/audit/memory"
	auditpostgres "api/component/audit/postgres"
	"api/component/cache"
	cachememory "api/component/cache/memory"
	"api/component/crypto"
	"api/component/hasher/argon2id"
	"api/component/imageproc/goimage"
	"api/component/mailer"
	maillog "api/component/mailer/log"
	"api/component/mailer/smtp"
	"api/component/observability"
	"api/component/pubsub"
	pubsubmemory "api/component/pubsub/memory"
	"api/component/push/expo"
	"api/component/queue"
	queuememory "api/component/queue/memory"
	"api/component/ratelimit"
	"api/component/realtime"
	"api/component/sms"
	smsemail "api/component/sms/email"
	"api/component/sms/stub"
	"api/component/sms/twilio"
	"api/component/storeverify"
	"api/component/storeverify/appstore"
	"api/component/storeverify/googleplay"
	"api/component/tokenprovider/jwt"
	"api/component/uploadprovider/s3"
	"api/internal/config"
	"api/internal/platform"
	"api/middleware"
)

// Runtime is the built Deps plus what the process owns and closes.
type Runtime struct {
	Deps  platform.Deps
	Queue queue.Queue
	Hub   *realtime.Hub
	close []func(context.Context) error
}

// Close releases everything in reverse build order; it keeps going after an error.
func (rt *Runtime) Close(ctx context.Context) error {
	var errs []error
	for i := len(rt.close) - 1; i >= 0; i-- {
		errs = append(errs, rt.close[i](ctx))
	}
	return errors.Join(errs...)
}

func (rt *Runtime) onClose(f func(context.Context) error) { rt.close = append(rt.close, f) }

// Build makes the components for cfg: drivers by CACHE_DRIVER / PUBSUB_DRIVER / QUEUE_DRIVER,
// Postgres, S3, SMTP, SMS by SMS_PROVIDER, tracing, Sentry, PostHog.
func Build(ctx context.Context, cfg *config.Config, log *slog.Logger) (*Runtime, error) {
	rt := &Runtime{}
	fail := func(err error) (*Runtime, error) {
		_ = rt.Close(context.Background())
		return nil, err
	}

	shutdownTracing, err := observability.SetupTracing(ctx, cfg.Obs.OTLPEndpoint, cfg.Obs.ServiceName)
	if err != nil {
		return fail(fmt.Errorf("tracing: %w", err))
	}
	rt.onClose(shutdownTracing)
	flushSentry, err := observability.SetupSentry(observability.SentryOptions{
		DSN: cfg.Obs.SentryDSN, Environment: firstNonEmpty(cfg.Obs.SentryEnvironment, cfg.AppEnv),
		Release: cfg.Obs.SentryRelease, SampleRate: cfg.Obs.SentryTracesSample, Production: cfg.IsProduction(),
	})
	if err != nil {
		return fail(fmt.Errorf("sentry: %w", err))
	}
	rt.onClose(func(context.Context) error { flushSentry(); return nil })
	analytics, err := observability.NewAnalytics(cfg.Obs.PostHogKey, cfg.Obs.PostHogHost, log)
	if err != nil {
		return fail(fmt.Errorf("posthog: %w", err))
	}
	rt.onClose(func(context.Context) error { return analytics.Close() })

	db, err := openDB(cfg.DatabaseURL, cfg.DB, log)
	if err != nil {
		return fail(err)
	}
	rt.onClose(func(context.Context) error {
		sqlDB, err := db.DB()
		if err != nil {
			return err
		}
		return sqlDB.Close()
	})

	c, ps, q, err := buildDrivers(ctx, cfg, log)
	if err != nil {
		return fail(err)
	}
	rt.Queue = q
	rt.onClose(func(context.Context) error { return c.Close() })
	rt.onClose(func(context.Context) error { return ps.Close() })
	rt.onClose(q.Close)
	rt.Hub = realtime.NewHub(ps, log, cfg.CORSAllowedOrigin)
	rt.onClose(rt.Hub.Close)

	tokens, err := jwt.New(cfg.Auth.JWTPrivateKey, cfg.Auth.JWTPublicKey)
	if err != nil {
		return fail(err)
	}
	cipher, err := crypto.NewAESGCM(cfg.Crypto.EncryptionKey)
	if err != nil {
		return fail(err)
	}
	uploads, err := s3.New(ctx, s3.Options{
		Bucket: cfg.S3.Bucket, Region: cfg.S3.Region, AccessKeyID: cfg.S3.AccessKeyID,
		SecretAccessKey: cfg.S3.SecretAccessKey, Endpoint: cfg.S3.Endpoint,
		ForcePathStyle: cfg.S3.ForcePathStyle, KeyPrefix: cfg.S3.KeyPrefix,
	})
	if err != nil {
		return fail(fmt.Errorf("s3: %w", err))
	}
	mail, err := newMailer(cfg, log)
	if err != nil {
		return fail(err)
	}
	rt.onClose(func(context.Context) error { return mail.Close() })
	sender, err := newSMS(cfg, mail, log)
	if err != nil {
		return fail(err)
	}

	middleware.BindDenialAudit(auditpostgres.New(db))
	rt.Deps = platform.Deps{
		Config: cfg, Log: log, DB: db, Clock: clock.System{},
		Cache: c, PubSub: ps, Jobs: q, RateLimit: ratelimit.NewFixedWindow(c, ""),
		Tokens: tokens, Hasher: argon2id.New(argon2id.DefaultParams), Cipher: cipher,
		Uploads: uploads, Mailer: mail, SMS: sender, Push: expo.New(cfg.Expo.AccessToken),
		Audit: auditpostgres.New(db), Analytics: analytics, Guards: middleware.NewGuards(),
		Realtime: rt.Hub, Images: goimage.New(), Stores: newStores(cfg, log),
	}
	if err := withEvents(rt, db, log); err != nil {
		return fail(err)
	}
	return rt, nil
}

// Offline is the Deps of the OpenAPI dump: memory drivers, no DB, nothing dialled.
func Offline(cfg *config.Config, log *slog.Logger) *Runtime {
	c, ps, q := memoryDrivers(log)
	cipher, _ := crypto.NewAESGCM("")
	var a audit.Writer = auditmemory.New()
	mail := maillog.New(log)
	hub := realtime.NewHub(ps, log, cfg.CORSAllowedOrigin)
	return &Runtime{
		Queue: q,
		Hub:   hub,
		Deps: platform.Deps{
			Config: cfg, Log: log, Clock: clock.System{},
			Cache: c, PubSub: ps, Jobs: q, RateLimit: ratelimit.NewFixedWindow(c, ""),
			Hasher: argon2id.New(argon2id.DefaultParams), Cipher: cipher,
			Mailer: mail, SMS: stub.New(log), Push: expo.New(""), Audit: a,
			Analytics: observability.NoopAnalytics{}, Guards: middleware.NewGuards(),
			Realtime: hub, Images: goimage.New(), Stores: newStores(cfg, log),
		},
		close: []func(context.Context) error{
			func(context.Context) error { return c.Close() },
			func(context.Context) error { return ps.Close() },
			q.Close,
		},
	}
}

// newStores builds the store drivers; without credentials they answer STORE_UNAVAILABLE.
func newStores(cfg *config.Config, log *slog.Logger) storeverify.Stores {
	st := cfg.Stores
	return storeverify.Stores{
		AppStore: appstore.New(appstore.Config{
			BundleID: st.AppStoreBundleID, IssuerID: st.AppStoreIssuerID, KeyID: st.AppStoreKeyID,
			PrivateKey: st.AppStorePrivateKey, Environment: st.AppStoreEnvironment, AppAppleID: st.AppStoreAppAppleID,
			RootCerts: st.AppStoreRootCerts, AcceptSandbox: st.AppStoreAcceptSandbox,
		}, log),
		GooglePlay: googleplay.New(googleplay.Config{
			PackageName: st.GooglePlayPackageName, ServiceAccount: st.GooglePlayServiceAccount,
			PubSubAudience: st.GooglePlayPubSubAudience, PubSubServiceEmail: st.GooglePlayPubSubServiceEmail,
		}, log),
	}
}

// memoryDrivers are the memory implementations; config.Load refuses any other driver until one
// is added (e.g. component/cache/redis + CACHE_DRIVER=redis, picked here).
func memoryDrivers(log *slog.Logger) (cache.Cache, pubsub.PubSub, queue.Queue) {
	return cachememory.New(time.Minute), pubsubmemory.New(64), queuememory.New(log, 4, 1024)
}

// openDB opens the pool of DB_MAX_OPEN_CONNS / DB_MAX_IDLE_CONNS / DB_CONN_MAX_LIFETIME_S whose
// connections run with statement_timeout DB_STATEMENT_TIMEOUT_MS (ENG-575). Waiting for a free
// connection is bounded by the caller's ctx (the request deadline, a job's timeout).
func openDB(databaseURL string, opts config.DB, log *slog.Logger) (*gorm.DB, error) {
	dsn, err := postgresDSN(databaseURL, opts.StatementTimeout())
	if err != nil {
		return nil, err
	}
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:                 gormlogger.NewSlogLogger(log, gormlogger.Config{SlowThreshold: 500 * time.Millisecond, LogLevel: gormlogger.Warn, IgnoreRecordNotFoundError: true}),
		SkipDefaultTransaction: true,
		TranslateError:         true,
		NowFunc:                func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		return nil, fmt.Errorf("database: %w", err)
	}
	sqlDB, err := db.DB()
	if err != nil {
		return nil, err
	}
	sqlDB.SetMaxOpenConns(opts.MaxOpenConns)
	sqlDB.SetMaxIdleConns(opts.MaxIdleConns)
	sqlDB.SetConnMaxLifetime(opts.ConnMaxLifetime())
	sqlDB.SetConnMaxIdleTime(5 * time.Minute)
	return db, nil
}

// postgresDSN accepts the Prisma-style DATABASE_URL: `?schema=x` becomes `search_path=x`. It sets
// the startup parameter statement_timeout (milliseconds) on every connection, replacing one the URL
// carries, so requests and jobs alike are bounded (ENG-575).
func postgresDSN(raw string, statementTimeout time.Duration) (string, error) {
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("DATABASE_URL: %w", err)
	}
	q := u.Query()
	if schema := q.Get("schema"); schema != "" {
		q.Del("schema")
		q.Set("search_path", schema)
	}
	if statementTimeout > 0 {
		q.Set("statement_timeout", strconv.FormatInt(statementTimeout.Milliseconds(), 10))
	}
	u.RawQuery = q.Encode()
	return u.String(), nil
}

func newMailer(cfg *config.Config, log *slog.Logger) (mailer.Mailer, error) {
	if cfg.Mail.SMTPHost == "" {
		return maillog.New(log), nil
	}
	return smtp.New(smtp.Options{
		Host: cfg.Mail.SMTPHost, Port: cfg.Mail.SMTPPort, User: cfg.Mail.SMTPUser,
		Password: cfg.Mail.SMTPPassword, Secure: cfg.Mail.SMTPSecure, From: cfg.Mail.From,
	})
}

func newSMS(cfg *config.Config, mail mailer.Mailer, log *slog.Logger) (sms.Sender, error) {
	switch cfg.SMS.Provider {
	case "stub":
		return stub.New(log), nil
	case "email":
		if !smsemail.AllowedSMTPHost(cfg.Mail.SMTPHost) {
			return nil, fmt.Errorf("SMS_PROVIDER=email needs a catch-all SMTP_HOST (got %q)", cfg.Mail.SMTPHost)
		}
		return smsemail.New(mail, cfg.SMS.EmailDomain), nil
	case "twilio":
		return twilio.New(twilio.Options{
			AccountSID: cfg.SMS.TwilioAccountSID, AuthToken: cfg.SMS.TwilioAuthToken,
			ServiceSID: cfg.SMS.TwilioServiceSID, From: cfg.SMS.TwilioFrom,
		}), nil
	default:
		return nil, fmt.Errorf("SMS_PROVIDER=%q is not stub, email or twilio", cfg.SMS.Provider)
	}
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}
