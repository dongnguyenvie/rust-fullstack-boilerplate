// Package biz is member sign-in (email and phone OTP, Google, Apple, Facebook), device sessions,
// consent and the member token check. Each file is one use case with the interfaces it needs.
package biz

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/cache"
	"api/component/mailer/templates"
	"api/component/observability"
	"api/component/pubsub"
	"api/component/ratelimit"
	"api/component/sms"
	"api/component/tokenprovider"
	"api/module/auth/port"
)

// Store is the persistence of the auth module (storage implements it).
type Store interface {
	SignInStore
	SessionStore
	ConsentStore
	MemberCheckStore
	AppleGrantStore
}

// Mailer sends a templated mail of packages/email by name (component/mailer/templates).
type Mailer interface {
	Send(ctx context.Context, template, to string, data templates.Data, opts ...templates.Option) error
}

// Settings are the config values the module reads.
type Settings struct {
	OTPSecret        string
	AccessTTL        time.Duration
	RefreshTTL       time.Duration
	MaxSessions      int
	AllowedCountries []string
	GoogleClientIDs  []string
	AppleAudiences   []string
	FacebookAppID    string
	FacebookSecret   string
}

// Deps are what the auth service is built from.
type Deps struct {
	Settings  Settings
	Store     Store
	Log       *slog.Logger
	Clock     clock.Clock
	Cache     cache.Cache
	Limiter   ratelimit.Limiter
	Tokens    tokenprovider.Provider
	PubSub    pubsub.PubSub
	Analytics observability.Analytics
	SMS       sms.Sender
	Mail      Mailer
	Verifier  IdentityVerifier
	Grants    AppleGrants
	BanList   BanListChecker
	Appeals   SanctionAppeals
	Legal     LegalVersions
}

// Service implements every auth use case.
type Service struct {
	Deps
}

// New returns the service.
func New(d Deps) *Service { return &Service{Deps: d} }

var _ port.Accounts = (*Service)(nil)

// publish sends a domain event; a failure is logged, never returned (listeners are best effort).
func (s *Service) publish(ctx context.Context, topic string, payload any) {
	raw, err := json.Marshal(payload)
	if err == nil {
		err = s.PubSub.Publish(ctx, topic, raw)
	}
	if err != nil {
		s.Log.WarnContext(ctx, "auth: publish failed", "topic", topic, "err", err)
	}
}
