// Package config reads the typed environment of the API. Names are the ones of
// apps/api/.env.example for the kept features; a new variable is added here and to .env.example.
package config

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/caarlos0/env/v11"
)

// Drivers of the infrastructure components (internal/app picks the implementation).
const (
	DriverMemory = "memory"
)

// Config is the whole environment of the API process.
type Config struct {
	Port              int      `env:"PORT" envDefault:"7001"`
	NodeEnv           string   `env:"NODE_ENV" envDefault:"development"`
	AppEnv            string   `env:"APP_ENV"`
	CORSAllowedOrigin []string `env:"CORS_ALLOWED_ORIGINS" envSeparator:"," envDefault:"http://localhost:3000,http://localhost:3001"`
	PublicWebURL      string   `env:"PUBLIC_WEB_URL" envDefault:"http://localhost:3001"`
	PublicAPIURL      string   `env:"PUBLIC_API_URL" envDefault:"http://localhost:7001"`
	TrustProxyHops    int      `env:"TRUST_PROXY_HOPS" envDefault:"1"`
	ShutdownTimeoutMS int      `env:"SHUTDOWN_TIMEOUT_MS" envDefault:"15000"`
	SupportInboxEmail string   `env:"SUPPORT_INBOX_EMAIL"`

	DatabaseURL string `env:"DATABASE_URL" envDefault:"postgresql://user:password@localhost:5432/heart_flint?sslmode=disable"`

	CacheDriver  string `env:"CACHE_DRIVER" envDefault:"memory"`
	PubSubDriver string `env:"PUBSUB_DRIVER" envDefault:"memory"`
	QueueDriver  string `env:"QUEUE_DRIVER" envDefault:"memory"`
	// JobsWorkers=on runs the queue handlers and schedules in this process (cmd/api --worker overrides it).
	JobsWorkers string `env:"JOBS_WORKERS" envDefault:"on"`

	Auth   Auth
	SMS    SMS
	S3     S3
	Mail   Mail
	Crypto Crypto
	Obs    Observability
	Expo   Expo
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
}

// Mail is the outgoing SMTP server. An empty SMTP_HOST logs mails instead of sending them.
type Mail struct {
	SMTPHost          string `env:"SMTP_HOST" envDefault:"localhost"`
	SMTPPort          int    `env:"SMTP_PORT" envDefault:"1025"`
	SMTPUser          string `env:"SMTP_USER"`
	SMTPPassword      string `env:"SMTP_PASSWORD"`
	SMTPSecure        bool   `env:"SMTP_SECURE" envDefault:"false"`
	From              string `env:"MAIL_FROM" envDefault:"Heart Flint <no-reply@heartflint.app>"`
	MarketingMailFrom string `env:"MARKETING_MAIL_FROM" envDefault:"Heart Flint <hello@heartflint.app>"`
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

// Load parses the environment and checks what must hold before boot.
func Load() (*Config, error) {
	cfg, err := env.ParseAs[Config]()
	if err != nil {
		return nil, fmt.Errorf("config: %w", err)
	}
	if cfg.AppEnv == "" {
		cfg.AppEnv = cfg.NodeEnv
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
	for name, driver := range map[string]string{
		"CACHE_DRIVER":  c.CacheDriver,
		"PUBSUB_DRIVER": c.PubSubDriver,
		"QUEUE_DRIVER":  c.QueueDriver,
	} {
		if driver != DriverMemory {
			errs = append(errs, fmt.Errorf("config: %s=%q is not implemented (memory)", name, driver))
		}
	}
	return errors.Join(errs...)
}
