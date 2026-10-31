// Package biz is member sign-in (email and phone OTP, Google, Apple, Facebook), device sessions,
// consent and the member token check. Each file is one use case with the interfaces it needs.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/cache"
	"api/component/events"
	"api/component/mailer/templates"
	"api/component/observability"
	"api/component/ratelimit"
	"api/component/sms"
	"api/component/tokenprovider"
)

// Store is the auth storage: every use case's store (storage.Store implements it).
type Store interface {
	SignInStore
	RefreshSessionStore
	StartSessionStore
	MySessionsStore
	SignOutStore
	SignOutEverywhereStore
	RevokeSessionStore
	RevokeAllSessionsStore
	ConsentStore
	ValidateMemberTokenStore
	AppleGrantStore
	// gen:store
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

// Deps are the components and providers the use cases share.
type Deps struct {
	Settings  Settings
	Log       *slog.Logger
	Clock     clock.Clock
	Cache     cache.Cache
	Limiter   ratelimit.Limiter
	Tokens    tokenprovider.Provider
	Events    events.Publisher
	Analytics observability.Analytics
	SMS       sms.Sender
	Mail      Mailer
	Verifier  IdentityVerifier
	Grants    AppleGrants

	Members Members
	BanList BanListChecker
	Appeals SanctionAppeals
	Legal   LegalVersions
}
