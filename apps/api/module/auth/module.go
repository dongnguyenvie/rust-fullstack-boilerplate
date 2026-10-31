// Package auth is member sign-in (email and phone OTP, Google, Apple, Facebook), device sessions,
// consent, sign-out and the member token check of middleware.MemberAuth.
package auth

import (
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/platform"
	"api/module/auth/biz"
	"api/module/auth/idp"
	"api/module/auth/port"
	"api/module/auth/storage"
	authhttp "api/module/auth/transport/http"
)

// Providers are the cross-module interfaces auth consumes; internal/app wires them (no-ops until
// their module is merged).
type Providers struct {
	BanList biz.BanListChecker
	Appeals biz.SanctionAppeals
	Legal   biz.LegalVersions
}

// Module is the auth module.
type Module struct {
	svc  *biz.Service
	http *authhttp.Handler
}

// New builds the module and binds the member token validator.
func New(d platform.Deps, p Providers) *Module {
	cfg := d.Config.Auth
	settings := biz.Settings{
		OTPSecret:        cfg.OTPSecret,
		AccessTTL:        time.Duration(cfg.AccessTTLS) * time.Second,
		RefreshTTL:       time.Duration(cfg.RefreshTTLDays) * 24 * time.Hour,
		MaxSessions:      cfg.MaxSessions,
		AllowedCountries: d.Config.SMS.AllowedCountries,
		GoogleClientIDs:  nonEmpty(cfg.GoogleClientIDIOS, cfg.GoogleClientIDAndr, cfg.GoogleClientIDWeb),
		AppleAudiences:   nonEmpty(cfg.AppleBundleID, cfg.AppleServicesID),
		FacebookAppID:    cfg.FacebookAppID,
		FacebookSecret:   cfg.FacebookAppSecret,
	}
	svc := biz.New(biz.Deps{
		Settings: settings, Store: storage.New(d.DB), Log: d.Log.With("module", "auth"), Clock: d.Clock,
		Cache: d.Cache, Limiter: d.RateLimit, Tokens: d.Tokens, Events: d.Events, Analytics: d.Analytics,
		SMS: d.SMS, Mail: templates.New(d.Mailer), Verifier: idp.NewVerifier(),
		Grants: &idp.AppleGrants{
			TeamID: cfg.AppleTeamID, KeyID: cfg.AppleKeyID, PrivateKey: cfg.ApplePrivateKey, Cipher: d.Cipher, Log: d.Log,
		},
		BanList: p.BanList, Appeals: p.Appeals, Legal: p.Legal,
	})
	d.Guards.BindMember(svc)
	return &Module{svc: svc, http: authhttp.New(svc, d.Guards, d.RateLimit)}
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
func (m *Module) Accounts() port.Accounts { return m.svc }

// Register adds the operations to the /v1 group.
func (m *Module) Register(api huma.API) { m.http.Register(api) }

// Jobs binds no job: OTP, sessions and consent need none.
func (m *Module) Jobs(r queue.Registry) {
	// gen:jobs
}
