// Package config reads the typed environment of the API. Names are the ones of .env.example; a
// new variable is added here and to .env.example.
package config

import (
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/caarlos0/env/v11"
)

// defaultSMTPHost is the catch-all Mailpit host of the dev stack, used when SMTP_HOST is unset.
const defaultSMTPHost = "localhost"

// Drivers of the infrastructure components (internal/app picks the implementation).
const (
	DriverMemory = "memory"
	DriverRedis  = "redis"
)

// Config is the whole environment of the API process: every variable of .env.example.
type Config struct {
	Port              int      `env:"PORT" envDefault:"7001"`
	NodeEnv           string   `env:"NODE_ENV" envDefault:"development"`
	AppEnv            string   `env:"APP_ENV"`
	CORSAllowedOrigin []string `env:"CORS_ALLOWED_ORIGINS" envSeparator:"," envDefault:"http://localhost:3000,http://localhost:3001"`
	PublicWebURL      string   `env:"PUBLIC_WEB_URL" envDefault:"http://localhost:3001"`
	PublicAPIURL      string   `env:"PUBLIC_API_URL" envDefault:"http://localhost:7001"`
	// PublicAPIDocs serves /docs and /openapi.* in production too (they are open in other environments).
	PublicAPIDocs     bool `env:"PUBLIC_API_DOCS" envDefault:"false"`
	TrustProxyHops    int  `env:"TRUST_PROXY_HOPS" envDefault:"0"`
	ShutdownTimeoutMS int  `env:"SHUTDOWN_TIMEOUT_MS" envDefault:"15000"`
	// ShutdownDrainMS: after SIGTERM /readyz answers 503 and the process keeps serving this long (ENG-575).
	ShutdownDrainMS int `env:"SHUTDOWN_DRAIN_MS" envDefault:"5000"`
	// RequestTimeoutMS is the deadline of every operation's ctx (ENG-575).
	RequestTimeoutMS  int    `env:"REQUEST_TIMEOUT_MS" envDefault:"15000"`
	SupportInboxEmail string `env:"SUPPORT_INBOX_EMAIL"`

	DatabaseURL string `env:"DATABASE_URL" envDefault:"postgresql://user:password@localhost:5432/go_ts_boilerplate?sslmode=disable"`
	DB          DB

	CacheDriver  string `env:"CACHE_DRIVER" envDefault:"memory"`
	PubSubDriver string `env:"PUBSUB_DRIVER" envDefault:"memory"`
	QueueDriver  string `env:"QUEUE_DRIVER" envDefault:"memory"`
	// TZ pins the process time zone (read by the Go runtime too); cron schedules always run in UTC.
	TZ string `env:"TZ" envDefault:"UTC"`
	// JobsWorkers=on runs the queue handlers and schedules in this process (cmd/api --worker overrides it).
	JobsWorkers string `env:"JOBS_WORKERS" envDefault:"on"`
	Deploy

	Auth       Auth
	SMS        SMS
	S3         S3
	Mail       Mail
	Crypto     Crypto
	Obs        Observability
	Expo       Expo
	Redis      Redis
	Realtime   Realtime
	Stores     Stores
	Moderation Moderation
	Profiles   Profiles
	Chat       Chat
	Users      Users
	Seed       Seed
}

// DB bounds the database: per-statement time and the connection pool (ENG-575).
type DB struct {
	// StatementTimeoutMS is Postgres statement_timeout on every connection, below REQUEST_TIMEOUT_MS.
	StatementTimeoutMS int `env:"DB_STATEMENT_TIMEOUT_MS" envDefault:"10000"`
	MaxOpenConns       int `env:"DB_MAX_OPEN_CONNS" envDefault:"20"`
	MaxIdleConns       int `env:"DB_MAX_IDLE_CONNS" envDefault:"10"`
	ConnMaxLifetimeS   int `env:"DB_CONN_MAX_LIFETIME_S" envDefault:"1800"`
}

// Auth holds token keys, lifetimes and the social sign-in audiences.
type Auth struct {
	JWTPrivateKey      string   `env:"JWT_PRIVATE_KEY"`
	JWTPublicKey       string   `env:"JWT_PUBLIC_KEY"`
	AdminAccessTTLS    int      `env:"JWT_EXPIRES_IN_S" envDefault:"86400"`
	AccessTTLS         int      `env:"AUTH_ACCESS_TTL_S" envDefault:"900"`
	RefreshTTLDays     int      `env:"AUTH_REFRESH_TTL_DAYS" envDefault:"30"`
	MaxSessions        int      `env:"AUTH_MAX_SESSIONS" envDefault:"10"`
	OTPSecret          string   `env:"AUTH_OTP_SECRET"`
	GoogleClientIDIOS  string   `env:"GOOGLE_CLIENT_ID_IOS"`
	GoogleClientIDAndr string   `env:"GOOGLE_CLIENT_ID_ANDROID"`
	GoogleClientIDWeb  string   `env:"GOOGLE_CLIENT_ID_WEB"`
	FacebookAppID      string   `env:"FACEBOOK_APP_ID"`
	FacebookAppSecret  string   `env:"FACEBOOK_APP_SECRET"`
	AppleBundleID      string   `env:"APPLE_BUNDLE_ID"`
	AppleServicesID    string   `env:"APPLE_SERVICES_ID"`
	AppleTeamID        string   `env:"APPLE_TEAM_ID"`
	AppleKeyID         string   `env:"APPLE_KEY_ID"`
	ApplePrivateKey    string   `env:"APPLE_PRIVATE_KEY"`
	AdminEmail         string   `env:"ADMIN_EMAIL"`
	AdminPassword      string   `env:"ADMIN_PASSWORD"`
	MarketingUnsubKey  string   `env:"MARKETING_UNSUBSCRIBE_SECRET"`
	EmailWebhookSecret string   `env:"EMAIL_WEBHOOK_SECRET"`
	SESSNSTopicARNs    []string `env:"SES_SNS_TOPIC_ARNS" envSeparator:","`
}

// SMS is the phone sign-in sender (ACC-150..155).
type SMS struct {
	Provider         string   `env:"SMS_PROVIDER" envDefault:"stub"`
	AllowedCountries []string `env:"SMS_ALLOWED_COUNTRIES" envSeparator:"," envDefault:"VN"`
	EmailDomain      string   `env:"SMS_EMAIL_DOMAIN" envDefault:"phone.test"`
	TwilioAccountSID string   `env:"TWILIO_ACCOUNT_SID"`
	TwilioAuthToken  string   `env:"TWILIO_AUTH_TOKEN"`
	TwilioServiceSID string   `env:"TWILIO_MESSAGING_SERVICE_SID"`
	TwilioFrom       string   `env:"TWILIO_FROM"`
}

// S3 is the S3-compatible object storage.
type S3 struct {
	Bucket          string `env:"S3_BUCKET"`
	AccessKeyID     string `env:"S3_ACCESS_KEY_ID"`
	SecretAccessKey string `env:"S3_SECRET_ACCESS_KEY"`
	Region          string `env:"S3_REGION" envDefault:"us-east-1"`
	Endpoint        string `env:"S3_ENDPOINT"`
	ForcePathStyle  bool   `env:"S3_FORCE_PATH_STYLE" envDefault:"false"`
	KeyPrefix       string `env:"S3_KEY_PREFIX"`
	PresignTTLS     int    `env:"S3_PRESIGN_TTL_S" envDefault:"900"`
	PublicURL       string `env:"S3_PUBLIC_URL"`
	// PhotoCDNURL, when set, makes photo URLs <PHOTO_CDN_URL>/<key> instead of presigned.
	PhotoCDNURL string `env:"PHOTO_CDN_URL"`
}

// Mail is the outgoing SMTP server. An empty SMTP_HOST logs mails instead of sending them. The
// envDefault is not on SMTP_HOST: the library replaces an empty value with its default, so an
// explicit SMTP_HOST= would never reach the production refusal. Load applies the localhost
// (Mailpit) default only when the variable is unset.
type Mail struct {
	SMTPHost          string `env:"SMTP_HOST"`
	SMTPPort          int    `env:"SMTP_PORT" envDefault:"1025"`
	SMTPUser          string `env:"SMTP_USER"`
	SMTPPassword      string `env:"SMTP_PASSWORD"`
	SMTPSecure        bool   `env:"SMTP_SECURE" envDefault:"false"`
	From              string `env:"MAIL_FROM" envDefault:"Boilerplate <no-reply@boilerplate.example.com>"`
	MarketingMailFrom string `env:"MARKETING_MAIL_FROM" envDefault:"Boilerplate <hello@boilerplate.example.com>"`
}

// Crypto is the field encryption key (AES-256-GCM, base64 of 32 bytes).
type Crypto struct {
	EncryptionKey string `env:"APP_ENCRYPTION_KEY"`
}

// Observability configures logs, tracing, error tracking and analytics.
type Observability struct {
	LogLevel           string  `env:"LOG_LEVEL" envDefault:"info"`
	OTLPEndpoint       string  `env:"OTEL_EXPORTER_OTLP_ENDPOINT"`
	ServiceName        string  `env:"OTEL_SERVICE_NAME" envDefault:"api"`
	SentryDSN          string  `env:"SENTRY_DSN"`
	SentryEnvironment  string  `env:"SENTRY_ENVIRONMENT"`
	SentryRelease      string  `env:"SENTRY_RELEASE"`
	SentryTracesSample float64 `env:"SENTRY_TRACES_SAMPLE_RATE" envDefault:"-1"`
	PostHogKey         string  `env:"POSTHOG_KEY"`
	PostHogHost        string  `env:"POSTHOG_HOST" envDefault:"https://eu.i.posthog.com"`
}

// Expo is the Expo push service.
type Expo struct {
	AccessToken string `env:"EXPO_ACCESS_TOKEN"`
}

// Stores are the App Store and Google Play in-app purchase settings (subscriptions.md).
type Stores struct {
	AppStoreBundleID             string   `env:"APP_STORE_BUNDLE_ID"`
	AppStoreIssuerID             string   `env:"APP_STORE_ISSUER_ID"`
	AppStoreKeyID                string   `env:"APP_STORE_KEY_ID"`
	AppStorePrivateKey           string   `env:"APP_STORE_PRIVATE_KEY"`
	AppStoreEnvironment          string   `env:"APP_STORE_ENVIRONMENT" envDefault:"Sandbox"`
	AppStoreAppAppleID           string   `env:"APP_STORE_APP_APPLE_ID"`
	AppStoreAcceptSandbox        bool     `env:"APP_STORE_ACCEPT_SANDBOX" envDefault:"false"`
	AppStoreRootCerts            []string `env:"APP_STORE_ROOT_CERTS" envSeparator:","`
	GooglePlayPackageName        string   `env:"GOOGLE_PLAY_PACKAGE_NAME"`
	GooglePlayServiceAccount     string   `env:"GOOGLE_PLAY_SERVICE_ACCOUNT"`
	GooglePlayPubSubAudience     string   `env:"GOOGLE_PLAY_PUBSUB_AUDIENCE"`
	GooglePlayPubSubServiceEmail string   `env:"GOOGLE_PLAY_PUBSUB_SERVICE_ACCOUNT_EMAIL"`
}

// Moderation is photo / video screening, selfie verification and the ban list (moderation.md).
type Moderation struct {
	PhotoScreeningProvider     string   `env:"PHOTO_SCREENING_PROVIDER" envDefault:"stub"`
	PhotoScreeningRejectAt     float64  `env:"PHOTO_SCREENING_REJECT_AT" envDefault:"90"`
	PhotoScreeningReviewAt     float64  `env:"PHOTO_SCREENING_REVIEW_AT" envDefault:"50"`
	PhotoScreeningRejectLabels []string `env:"PHOTO_SCREENING_REJECT_LABELS" envSeparator:","`
	VideoScreeningProvider     string   `env:"VIDEO_SCREENING_PROVIDER" envDefault:"stub"`
	FaceVerificationProvider   string   `env:"FACE_VERIFICATION_PROVIDER" envDefault:"stub"`
	VerificationAutoApprove    bool     `env:"VERIFICATION_AUTO_APPROVE" envDefault:"false"`
	VerificationAutoApproveAt  float64  `env:"VERIFICATION_AUTO_APPROVE_AT"`
	RekognitionRegion          string   `env:"REKOGNITION_REGION"`
	RekognitionAccessKeyID     string   `env:"REKOGNITION_ACCESS_KEY_ID"`
	RekognitionSecretAccessKey string   `env:"REKOGNITION_SECRET_ACCESS_KEY"`
	// BanListSecret is the HMAC key of the ban list (ACC-70) and the underage block; never change it.
	BanListSecret string `env:"BAN_LIST_SECRET"`
	// ContactBlockPepper peppers contact-block hashes (SAF-49), rotated with CONTACT_BLOCK_RULES.pepperVersion.
	ContactBlockPepper string `env:"CONTACT_BLOCK_PEPPER"`
}

// Profiles holds Spotify on profiles (PRO-160..167); an empty client id uses the dev stub.
type Profiles struct {
	SpotifyClientID     string `env:"SPOTIFY_CLIENT_ID"`
	SpotifyClientSecret string `env:"SPOTIFY_CLIENT_SECRET"`
	SpotifyRedirectURI  string `env:"SPOTIFY_REDIRECT_URI"`
}

// Chat holds the offensive-text classifier (CHA-62, CHA-63), GIFs (CHA-70) and calls (CHA-104..106).
type Chat struct {
	OffensiveTextProvider  string  `env:"OFFENSIVE_TEXT_PROVIDER" envDefault:"wordlist"`
	OffensiveTextURL       string  `env:"OFFENSIVE_TEXT_URL"`
	OffensiveTextThreshold float64 `env:"OFFENSIVE_TEXT_THRESHOLD" envDefault:"0.8"`
	GiphyAPIKey            string  `env:"GIPHY_API_KEY"`
	LiveKitURL             string  `env:"LIVEKIT_URL"`
	LiveKitAPIKey          string  `env:"LIVEKIT_API_KEY"`
	LiveKitAPISecret       string  `env:"LIVEKIT_API_SECRET"`
}

// Users holds the users module settings.
type Users struct {
	// LocationMinIntervalS is the minimum seconds between stored location updates; 0 = the module rule.
	LocationMinIntervalS int `env:"USERS_LOCATION_MIN_INTERVAL_S"`
}

// Seed is read by the seed command only (first admin, demo members), never by the running API.
type Seed struct {
	Demo        bool   `env:"SEED_DEMO" envDefault:"false"`
	DemoCount   int    `env:"SEED_DEMO_COUNT" envDefault:"200"`
	DemoCentres string `env:"SEED_DEMO_CENTRES"`
	DemoRadiusK int    `env:"SEED_DEMO_RADIUS_KM" envDefault:"15"`
	DevEmail    string `env:"SEED_DEV_EMAIL"`
}

// Load parses the environment and checks what must hold before boot.
func Load() (*Config, error) {
	cfg, err := env.ParseAs[Config]()
	if err != nil {
		return nil, fmt.Errorf("config: %w", err)
	}
	if cfg.AppEnv == "" {
		cfg.AppEnv = cfg.NodeEnv
	}
	if _, set := os.LookupEnv("SMTP_HOST"); !set {
		cfg.Mail.SMTPHost = defaultSMTPHost
	}
	if err := cfg.validate(); err != nil {
		return nil, err
	}
	return &cfg, nil
}

// IsProduction reports APP_ENV=production.
func (c *Config) IsProduction() bool { return c.AppEnv == "production" }

// ShutdownTimeout is SHUTDOWN_TIMEOUT_MS as a duration.
func (c *Config) ShutdownTimeout() time.Duration {
	return time.Duration(c.ShutdownTimeoutMS) * time.Millisecond
}

// ShutdownDrain is SHUTDOWN_DRAIN_MS as a duration.
func (c *Config) ShutdownDrain() time.Duration {
	return time.Duration(c.ShutdownDrainMS) * time.Millisecond
}

// RequestTimeout is REQUEST_TIMEOUT_MS as a duration.
func (c *Config) RequestTimeout() time.Duration {
	return time.Duration(c.RequestTimeoutMS) * time.Millisecond
}

// StatementTimeout is DB_STATEMENT_TIMEOUT_MS as a duration.
func (d DB) StatementTimeout() time.Duration {
	return time.Duration(d.StatementTimeoutMS) * time.Millisecond
}

// ConnMaxLifetime is DB_CONN_MAX_LIFETIME_S as a duration.
func (d DB) ConnMaxLifetime() time.Duration {
	return time.Duration(d.ConnMaxLifetimeS) * time.Second
}

// WorkersEnabled reports JOBS_WORKERS=on.
func (c *Config) WorkersEnabled() bool { return !strings.EqualFold(c.JobsWorkers, "off") }

func (c *Config) validate() error {
	var errs []error
	if c.IsProduction() {
		required := map[string]string{
			"AUTH_OTP_SECRET":              c.Auth.OTPSecret,
			"APP_ENCRYPTION_KEY":           c.Crypto.EncryptionKey,
			"MARKETING_UNSUBSCRIBE_SECRET": c.Auth.MarketingUnsubKey,
			"JWT_PRIVATE_KEY":              c.Auth.JWTPrivateKey,
			"JWT_PUBLIC_KEY":               c.Auth.JWTPublicKey,
			"BAN_LIST_SECRET":              c.Moderation.BanListSecret,
			"CONTACT_BLOCK_PEPPER":         c.Moderation.ContactBlockPepper,
		}
		for name, value := range required {
			if value == "" {
				errs = append(errs, fmt.Errorf("config: %s is required in production", name))
			}
		}
		if c.SMS.Provider == "stub" || c.SMS.Provider == "email" {
			errs = append(errs, fmt.Errorf("config: SMS_PROVIDER=%s is refused in production", c.SMS.Provider))
		}
	}
	errs = append(errs, c.checkJWTKeys()...)
	errs = append(errs, c.validateRuntime()...)
	for name, driver := range map[string]string{
		"CACHE_DRIVER":  c.CacheDriver,
		"PUBSUB_DRIVER": c.PubSubDriver,
		"QUEUE_DRIVER":  c.QueueDriver,
	} {
		if driver != DriverMemory && driver != DriverRedis {
			errs = append(errs, fmt.Errorf("config: %s=%q is not implemented (memory, redis)", name, driver))
		}
	}
	errs = append(errs, c.validateDeploy()...)
	errs = append(errs, c.validateRedis()...)
	errs = append(errs, c.validateProduction()...)
	return errors.Join(errs...)
}

// validateRuntime checks the bounds of ENG-575: every limit positive, the statement timeout below
// the request deadline, the drain inside the shutdown budget, idle connections within the pool.
func (c *Config) validateRuntime() []error {
	var errs []error
	for _, v := range []struct {
		name  string
		value int
	}{
		{"SHUTDOWN_TIMEOUT_MS", c.ShutdownTimeoutMS},
		{"REQUEST_TIMEOUT_MS", c.RequestTimeoutMS},
		{"DB_STATEMENT_TIMEOUT_MS", c.DB.StatementTimeoutMS},
		{"DB_MAX_OPEN_CONNS", c.DB.MaxOpenConns},
		{"DB_CONN_MAX_LIFETIME_S", c.DB.ConnMaxLifetimeS},
	} {
		if v.value <= 0 {
			errs = append(errs, fmt.Errorf("config: %s must be positive (got %d)", v.name, v.value))
		}
	}
	if c.ShutdownDrainMS < 0 || c.ShutdownDrainMS >= c.ShutdownTimeoutMS {
		errs = append(errs, fmt.Errorf("config: SHUTDOWN_DRAIN_MS must be 0 or more and below SHUTDOWN_TIMEOUT_MS (got %d)", c.ShutdownDrainMS))
	}
	if c.DB.StatementTimeoutMS >= c.RequestTimeoutMS {
		errs = append(errs, fmt.Errorf("config: DB_STATEMENT_TIMEOUT_MS (%d) must be below REQUEST_TIMEOUT_MS (%d)", c.DB.StatementTimeoutMS, c.RequestTimeoutMS))
	}
	if c.DB.MaxIdleConns < 0 || c.DB.MaxIdleConns > c.DB.MaxOpenConns {
		errs = append(errs, fmt.Errorf("config: DB_MAX_IDLE_CONNS must be between 0 and DB_MAX_OPEN_CONNS (got %d)", c.DB.MaxIdleConns))
	}
	return errs
}
