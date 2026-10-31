// Package users is the member's own account: onboarding steps, locale, location, passport,
// identities and contact changes, deletion / restore / purge, the data export, and the member
// data of the admin console (directory, detail sections, metrics).
package users

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	adminport "api/module/admin/port"
	authport "api/module/auth/port"
	"api/module/users/biz"
	"api/module/users/geocoding"
	"api/module/users/model"
	"api/module/users/port"
	"api/module/users/storage"
	usershttp "api/module/users/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Accounts is the auth module (sign-in checks, OTP, sessions).
	Accounts authport.Accounts
	// Identities are the auth tables users reads and changes: identities, sessions, consents (auth).
	Identities authport.UsersReads
	// BanList answers the ban list (moderation).
	BanList biz.BanList
	// Photos counts the member's photos (photos).
	Photos biz.Photos
	// Entitlements are the plan values (subscriptions).
	Entitlements biz.Entitlements
	// AdminIndex answers the member search filters and marks (subscriptions, moderation).
	AdminIndex biz.AdminUserIndex
	// Exports are the files of the other modules in the data export.
	Exports biz.Exports
}

// Module is the users module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

const (
	retryAttempts = 10
	retryBackoff  = time.Minute
	exportTries   = 3
)

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Settings: biz.Settings{
				LocationMinInterval: time.Duration(d.Config.Users.LocationMinIntervalS) * time.Second,
				BanListSecret:       d.Config.Moderation.BanListSecret, PublicWebURL: d.Config.PublicWebURL,
			},
			Log: d.Log.With("module", "users"), Clock: d.Clock, Cache: d.Cache, Limiter: d.RateLimit, Events: d.Events,
			Jobs: d.Jobs, Uploads: d.Uploads, Audit: d.Audit, Analytics: d.Analytics,
			Mail: templates.New(d.Mailer), Geocoding: geocoding.New(),
			Accounts: p.Accounts, Identities: p.Identities, BanList: p.BanList, Photos: p.Photos,
			Entitlements: p.Entitlements, AdminIndex: p.AdminIndex, Exports: p.Exports,
		},
	}
}

// Register adds the operations to the /v1 group.
func (m *Module) Register(api huma.API) {
	(&usershttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the purge, the Apple revoke, the data export and the hourly sweeps.
func (m *Module) Jobs(r queue.Registry) {
	retry := []queue.HandlerOption{queue.WithAttempts(retryAttempts), queue.WithBackoff(retryBackoff)}
	purge := biz.NewPurgeAccount(m.store, m.deps)
	r.Register(model.JobPurgeAccount, func(ctx context.Context, j queue.Job) error { return purge.Run(ctx, j.Payload) }, retry...)
	revoke := biz.NewRevokeAppleGrant(m.deps)
	r.Register(model.JobRevokeAppleGrant, func(ctx context.Context, j queue.Job) error { return revoke.Run(ctx, j.Payload) }, retry...)
	build := biz.NewBuildDataExport(m.store, m.deps)
	r.Register(model.JobBuildDataExport, func(ctx context.Context, j queue.Job) error {
		return build.Run(ctx, j, exportTries)
	}, queue.WithAttempts(exportTries))
	sweep := biz.NewPurgeSweep(m.store, m.deps)
	r.Register(model.JobPurgeSweep, func(ctx context.Context, j queue.Job) error { return sweep.Run(ctx, j.Payload) })
	expiry := biz.NewExportExpiry(m.store, m.deps)
	r.Register(model.JobExportExpiry, func(ctx context.Context, j queue.Job) error { return expiry.Run(ctx, j.Payload) })
	for _, s := range []string{model.JobPurgeSweep, model.JobExportExpiry} {
		if err := r.Schedule(s, "0 * * * *", s, nil); err != nil {
			m.deps.Log.Error("users: schedule not registered", "job", s, "err", err)
		}
	}
	// gen:jobs
}

// Members is the member lookup other modules use.
func (m *Module) Members() port.Members { return biz.NewMembers(m.store, m.deps) }

// Passports is the passport cities other modules show.
func (m *Module) Passports() port.Passports { return biz.NewPassports(m.store, m.deps) }

// Directory is the admin member search (admin.WithUserDirectory).
func (m *Module) Directory() adminport.UserDirectory { return biz.NewAdminDirectory(m.store, m.deps) }

// DetailSections are the users sections of the admin member detail (admin.WithUserDetailSections).
func (m *Module) DetailSections() []adminport.UserDetailSection {
	return usershttp.DetailSections(m.store, m.deps)
}

// Metrics is the dashboard source of the member counts (admin.WithMetricSources).
func (m *Module) Metrics() adminport.MetricSource {
	return metrics{uc: biz.NewMemberMetrics(m.store, m.deps)}
}
