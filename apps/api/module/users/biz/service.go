// Package biz is the member's own account: onboarding steps, locale, location, passport,
// identities and contact changes, deletion / restore / purge, the data export and the admin
// member search. Each file is one use case with the interfaces it needs.
package biz

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/component/mailer/templates"
	"api/component/observability"
	"api/component/pubsub"
	"api/component/queue"
	"api/component/ratelimit"
	"api/component/uploadprovider"
	"api/internal/enum"
	authport "api/module/auth/port"
)

// Accounts is what users needs from the auth module.
type Accounts interface {
	VerifyGoogle(ctx context.Context, idToken string) (authport.VerifiedIdentity, error)
	VerifyApple(ctx context.Context, identityToken, rawNonce string) (authport.VerifiedIdentity, error)
	VerifyFacebook(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string) (authport.VerifiedIdentity, error)
	StoreAppleGrant(ctx context.Context, subject, authorizationCode, clientID string)
	RevokeAppleGrant(ctx context.Context, refreshTokenEnc, clientID string) error
	RequestEmailOtp(ctx context.Context, email string, locale enum.Locale, ip string) (authport.OtpChallenge, error)
	ParsePhone(raw, country string) (authport.ParsedPhone, error)
	RequestPhoneOtp(ctx context.Context, phone authport.ParsedPhone, locale enum.Locale, ip string) (authport.OtpChallenge, error)
	VerifyOtp(ctx context.Context, challengeID, code string) (string, error)
	SendPhoneChangedNotice(ctx context.Context, previousE164, newE164 string, locale enum.Locale)
	HasCurrentConsent(ctx context.Context, userID string) (bool, error)
	StartSession(ctx context.Context, userID string, device authport.DeviceInput, meta authport.ClientMeta) (authport.AuthPayload, error)
	RevokeAllSessions(ctx context.Context, userID string) error
	RedeemRestoreToken(ctx context.Context, token string) (string, bool, error)
}

// BanList answers whether an identity value is on the ban list (moderation, HF-3.4).
type BanList interface {
	IsBanned(ctx context.Context, q authport.BanListQuery) (bool, error)
}

// Photos counts the member's photos (photos module, HF-3.1).
type Photos interface {
	// CountUsable is the photos not removed and not rejected (onboarding, PRO-2).
	CountUsable(ctx context.Context, userID string) (int, error)
	// CountActive is the photos not removed (analytics).
	CountActive(ctx context.Context, userID string) (int, error)
}

// Entitlements answers whether the member's plan has a paid feature (subscriptions, HF-3.5).
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
}

// Mailer sends a templated mail of packages/email by name (component/mailer/templates).
type Mailer interface {
	Send(ctx context.Context, template, to string, data templates.Data, opts ...templates.Option) error
}

// Settings are the config values the module reads.
type Settings struct {
	LocationMinInterval time.Duration
	BanListSecret       string
	PublicWebURL        string
}

// Deps are what the users service is built from.
type Deps struct {
	Settings     Settings
	Store        Store
	Log          *slog.Logger
	Clock        clock.Clock
	Cache        cache.Cache
	Limiter      ratelimit.Limiter
	PubSub       pubsub.PubSub
	Jobs         queue.Enqueuer
	Uploads      uploadprovider.Provider
	Audit        audit.Writer
	Analytics    observability.Analytics
	Accounts     Accounts
	BanList      BanList
	Photos       Photos
	Entitlements Entitlements
	Mail         Mailer
	Geocoding    Geocoding
	// ExportSources add the files of other modules to the data export (profiles, photos, ...).
	ExportSources []ExportSource
	// AdminIndex answers the member search filters other modules own.
	AdminIndex AdminUserIndex
}

// Store is the persistence of the users module (storage implements it).
type Store interface {
	MemberStore
	IdentityStore
	DeletionStore
	PurgeStore
	ExportStore
	PassportStore
	UnderageStore
	AdminStore
}

// Service implements every users use case.
type Service struct {
	Deps
}

// New returns the service.
func New(d Deps) *Service { return &Service{Deps: d} }

func (s *Service) publish(ctx context.Context, topic string, payload any) {
	raw, err := json.Marshal(payload)
	if err == nil {
		err = s.PubSub.Publish(ctx, topic, raw)
	}
	if err != nil {
		s.Log.WarnContext(ctx, "users: publish failed", "topic", topic, "err", err)
	}
}

func localeOf(l string) enum.Locale {
	if l == string(enum.LocaleVi) {
		return enum.LocaleVi
	}
	return enum.LocaleEn
}

func rateRule(limit int, window time.Duration) ratelimit.Rule {
	return ratelimit.Rule{Limit: limit, Window: window}
}
