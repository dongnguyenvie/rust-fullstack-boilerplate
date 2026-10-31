// Package auth is member sign-in (email and phone OTP, Google, Apple, Facebook), device sessions,
// consent, sign-out and the member token check of middleware.MemberAuth. It owns the identities,
// sessions and consents tables; the users row is read and written through the users port
// (users.AuthReads).
package auth

import (
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/auth/biz"
	"api/module/auth/idp"
	"api/module/auth/port"
	"api/module/auth/storage"
	authhttp "api/module/auth/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Members is the users row of sign-in and the token check (users).
	Members biz.Members
	// BanList answers the ban list (moderation).
	BanList biz.BanListChecker
	// Appeals gives the appeal fields of a refusal (moderation).
	Appeals biz.SanctionAppeals
	// Legal gives the current legal versions (appconfig).
	Legal biz.LegalVersions
}

// Module is the auth module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module and binds the member token validator.
func New(d platform.Deps, p Providers) *Module {
	cfg := d.Config.Auth
	m := &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Settings: biz.Settings{
				OTPSecret:        cfg.OTPSecret,
				AccessTTL:        time.Duration(cfg.AccessTTLS) * time.Second,
				RefreshTTL:       time.Duration(cfg.RefreshTTLDays) * 24 * time.Hour,
				MaxSessions:      cfg.MaxSessions,
				AllowedCountries: d.Config.SMS.AllowedCountries,
				GoogleClientIDs:  nonEmpty(cfg.GoogleClientIDIOS, cfg.GoogleClientIDAndr, cfg.GoogleClientIDWeb),
				AppleAudiences:   nonEmpty(cfg.AppleBundleID, cfg.AppleServicesID),
				FacebookAppID:    cfg.FacebookAppID,
				FacebookSecret:   cfg.FacebookAppSecret,
			},
			Log: d.Log.With("module", "auth"), Clock: d.Clock, Cache: d.Cache, Limiter: d.RateLimit, Tokens: d.Tokens,
			Events: d.Events, Analytics: d.Analytics, SMS: d.SMS, Mail: templates.New(d.Mailer), Verifier: idp.NewVerifier(),
			Grants: &idp.AppleGrants{
				TeamID: cfg.AppleTeamID, KeyID: cfg.AppleKeyID, PrivateKey: cfg.ApplePrivateKey, Cipher: d.Cipher, Log: d.Log,
			},
			Members: p.Members, BanList: p.BanList, Appeals: p.Appeals, Legal: p.Legal,
		},
	}
	d.Guards.BindMember(biz.NewValidateMemberToken(m.store, m.deps))
	return m
}

func nonEmpty(values ...string) []string {
	var out []string
	for _, v := range values {
		if v != "" {
			out = append(out, v)
		}
	}
	return out
}

// Accounts is what auth offers the users module.
func (m *Module) Accounts() port.Accounts { return newAccounts(m.store, m.deps) }

// Register adds the operations to the /v1 group.
func (m *Module) Register(api huma.API) {
	(&authhttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds no job: OTP, sessions and consent need none.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
