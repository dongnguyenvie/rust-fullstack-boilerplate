package config

import (
	"errors"
	"strings"
	"testing"
)

// samplePublicKey is the public half of the RS256 pair .env.example once shipped (ENG-576). Only the
// public key is kept here: the refusal works on the fingerprint, which a private key shares.
const samplePublicKey = "LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlJQklqQU5CZ2txaGtpRzl3MEJBUUVGQUFPQ0FROEFNSUlCQ2dLQ0FRRUF0VjNyNEhVT3VwQ0RxRHVKUkFpRgo4TVRsWkVmbnJFQlZSYXZ4SEdncmRkYk4wOWthMnBCQmtreFd3ZG0wTE1CK1VRK0hISDdXZzFQL1FsVS9jQTRzCmo1WjdENlZKRllUWkFyYS9ULzhnQ2x4Vzg4dUdER25PWEVULzFodkpLbUhPVTdibnlLeDc5VlZwalQzdTFRRkYKQmdyeWdTbWZXUWROeXp0L0tEd1BBQmRUaSt5Y0ZDSGRSaGNHVENST2VOcEtzN3BaNHNFNXFmb2pEODcyeHRENAo4ampvZnQrTDN3NDFnVTlHMWFHNFFmZ0d1cnkwOFJOQUo1ZkpQcDVTYWhmU2EydU53dG42SytycEs3MThocVVMCmVoYUtGZTl4ZW5OaU1RRytCMXBjbDRKWHZkZmNWZSswaXMvOEs0ZlFpM0d3a0FOT213OHNrMFcvNllPMGdFM1UKVFFJREFRQUIKLS0tLS1FTkQgUFVCTElDIEtFWS0tLS0tCg=="

// productionEnv sets what production needs besides the vars a test looks at, so Load reports only
// what the test changes. Every var a test relies on is set, whatever the shell exports.
func productionEnv(t *testing.T) {
	t.Helper()
	priv, pub, err := throwawayJWTPair()
	if err != nil {
		t.Fatal(err)
	}
	for k, v := range map[string]string{ //nolint:gosec // throwaway test values, not credentials
		"APP_ENV":                         "production",
		"NODE_ENV":                        "production",
		"DEPLOY_MODE":                     "single",
		"CACHE_DRIVER":                    "memory",
		"PUBSUB_DRIVER":                   "memory",
		"QUEUE_DRIVER":                    "memory",
		"REDIS_URL":                       "",
		"AUTH_OTP_SECRET":                 "otp-secret-otp-secret-otp-secret-0123",
		"APP_ENCRYPTION_KEY":              "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
		"MARKETING_UNSUBSCRIBE_SECRET":    "unsubscribe-secret",
		"BAN_LIST_SECRET":                 "ban-list-secret",
		"JWT_PRIVATE_KEY":                 priv,
		"JWT_PUBLIC_KEY":                  pub,
		"SMS_PROVIDER":                    "twilio",
		"TWILIO_ACCOUNT_SID":              "AC0000",
		"TWILIO_AUTH_TOKEN":               "token",
		"TWILIO_FROM":                     "+15550000000",
		"SMTP_HOST":                       "smtp.example.com",
		"REALTIME_MAX_SOCKETS_PER_MEMBER": "10",
	} {
		t.Setenv(k, v)
	}
}

func loadErr(t *testing.T) string {
	t.Helper()
	_, err := Load()
	if err == nil {
		return ""
	}
	return err.Error()
}

func TestProductionBaselineBoots(t *testing.T) {
	productionEnv(t)
	if msg := loadErr(t); msg != "" {
		t.Fatalf("the production baseline of this test must boot: %s", msg)
	}
}

// ENG-576: the sample pair is refused in production, whichever var carries it.
func TestProductionRefusesTheSampleJWTKey(t *testing.T) {
	productionEnv(t)
	t.Setenv("JWT_PUBLIC_KEY", samplePublicKey)
	if msg := loadErr(t); !strings.Contains(msg, "JWT_PUBLIC_KEY is the sample key") {
		t.Fatalf("sample public key accepted in production: %q", msg)
	}
	// a private key and its public half share one fingerprint, so the sample private key is caught too
	priv, pub, err := throwawayJWTPair()
	if err != nil {
		t.Fatal(err)
	}
	if a, b := jwtKeyFingerprint(priv), jwtKeyFingerprint(pub); a == "" || a != b {
		t.Fatalf("fingerprints differ: %q %q", a, b)
	}
	if jwtKeyFingerprint(samplePublicKey) != sampleJWTKeyFingerprint {
		t.Fatal("the kept fingerprint is not the sample pair's")
	}
}

func TestProductionNeedsAJWTPair(t *testing.T) {
	productionEnv(t)
	t.Setenv("JWT_PRIVATE_KEY", "")
	t.Setenv("JWT_PUBLIC_KEY", "")
	msg := loadErr(t)
	if !strings.Contains(msg, "JWT_PRIVATE_KEY is required") || !strings.Contains(msg, "JWT_PUBLIC_KEY is required") {
		t.Fatalf("production booted without a JWT pair: %q", msg)
	}
}

// Outside production empty keys get a throwaway pair (ENG-75, ENG-576), and the sample key is allowed.
func TestDevelopmentMakesAThrowawayPair(t *testing.T) {
	productionEnv(t)
	t.Setenv("APP_ENV", "test")
	t.Setenv("JWT_PRIVATE_KEY", "")
	t.Setenv("JWT_PUBLIC_KEY", "")
	a, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	b, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if a.Auth.JWTPrivateKey == "" || a.Auth.JWTPublicKey == "" {
		t.Fatal("no throwaway pair")
	}
	if jwtKeyFingerprint(a.Auth.JWTPrivateKey) != jwtKeyFingerprint(a.Auth.JWTPublicKey) {
		t.Fatal("the throwaway halves do not match")
	}
	if a.Auth.JWTPublicKey == b.Auth.JWTPublicKey {
		t.Fatal("each boot makes its own pair")
	}
	t.Setenv("JWT_PUBLIC_KEY", samplePublicKey)
	t.Setenv("JWT_PRIVATE_KEY", a.Auth.JWTPrivateKey)
	if msg := loadErr(t); strings.Contains(msg, "sample key") {
		t.Fatalf("the sample key is refused outside production: %q", msg)
	}
}

// ENG-576, ACC-155: stub providers and the log mailer are refused in production.
func TestProductionRefusesStubsAndTheLogMailer(t *testing.T) {
	for _, c := range []struct{ name, value, want string }{
		{"SMS_PROVIDER", "stub", "SMS_PROVIDER=stub is refused"},
		{"SMS_PROVIDER", "email", "SMS_PROVIDER=email is refused"},
		{"SMTP_HOST", "", "SMTP_HOST is required in production"},
	} {
		t.Run(c.name+"="+c.value, func(t *testing.T) {
			productionEnv(t)
			t.Setenv(c.name, c.value)
			if msg := loadErr(t); !strings.Contains(msg, c.want) {
				t.Fatalf("want %q, got %q", c.want, msg)
			}
			t.Setenv("APP_ENV", "test")
			t.Setenv("NODE_ENV", "test")
			if msg := loadErr(t); strings.Contains(msg, c.want) {
				t.Fatalf("refused outside production: %q", msg)
			}
		})
	}
}

// ENG-488: cluster needs the redis drivers and REDIS_URL; workers off need the redis queue.
func TestDeployModes(t *testing.T) {
	productionEnv(t)
	t.Setenv("DEPLOY_MODE", "cluster")
	msg := loadErr(t)
	for _, v := range []string{"CACHE_DRIVER=redis", "PUBSUB_DRIVER=redis", "QUEUE_DRIVER=redis"} {
		if !strings.Contains(msg, v) {
			t.Fatalf("cluster on memory drivers: want %q in %q", v, msg)
		}
	}
	for _, k := range []string{"CACHE_DRIVER", "PUBSUB_DRIVER", "QUEUE_DRIVER"} {
		t.Setenv(k, "redis")
	}
	if msg := loadErr(t); !strings.Contains(msg, "REDIS_URL is required") {
		t.Fatalf("redis drivers without REDIS_URL: %q", msg)
	}
	t.Setenv("REDIS_URL", "redis://127.0.0.1:1/0")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if !cfg.IsCluster() || cfg.WarnSingleReplica() || cfg.CheckWorkers(false) != nil {
		t.Fatalf("cluster: %+v", cfg.Deploy)
	}

	t.Setenv("DEPLOY_MODE", "single")
	for _, k := range []string{"CACHE_DRIVER", "PUBSUB_DRIVER", "QUEUE_DRIVER"} {
		t.Setenv(k, "memory")
	}
	if cfg, err = Load(); err != nil {
		t.Fatal(err)
	}
	if !cfg.WarnSingleReplica() {
		t.Fatal("single in production warns that it must be one replica")
	}
	if !errors.Is(cfg.CheckWorkers(false), ErrWorkersOffMemoryQueue) || cfg.CheckWorkers(true) != nil {
		t.Fatal("workers off on the memory queue must refuse to boot")
	}
	t.Setenv("DEPLOY_MODE", "both")
	if msg := loadErr(t); !strings.Contains(msg, "DEPLOY_MODE") {
		t.Fatalf("unknown mode accepted: %q", msg)
	}
}

// ACC-155, ENG-576: each secret production requires is reported when empty, and nothing else is
// (CONTACT_BLOCK_PEPPER left with contact blocking).
func TestProductionRequiredList(t *testing.T) {
	for _, name := range []string{
		"AUTH_OTP_SECRET", "APP_ENCRYPTION_KEY", "MARKETING_UNSUBSCRIBE_SECRET", "BAN_LIST_SECRET",
	} {
		t.Run(name, func(t *testing.T) {
			productionEnv(t)
			t.Setenv(name, "")
			if msg := loadErr(t); !strings.Contains(msg, name+" is required in production") {
				t.Fatalf("empty %s: %q", name, msg)
			}
		})
	}
	t.Run("CONTACT_BLOCK_PEPPER is not required", func(t *testing.T) {
		productionEnv(t)
		t.Setenv("CONTACT_BLOCK_PEPPER", "")
		if msg := loadErr(t); msg != "" {
			t.Fatalf("production refused without CONTACT_BLOCK_PEPPER: %s", msg)
		}
	})
}
