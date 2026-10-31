// Package users is the member's own account: onboarding steps, locale, location, passport,
// identities and contact changes, deletion / restore / purge, the data export, and the member
// data of the admin console (directory, detail sections, metrics).
package users

import (
	"context"
	"log/slog"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/enum"
	"api/internal/platform"
	adminport "api/module/admin/port"
	authport "api/module/auth/port"
	"api/module/users/biz"
	"api/module/users/geocoding"
	"api/module/users/model"
	"api/module/users/port"
	"api/module/users/storage"
	usershttp "api/module/users/transport/http"
)

// Providers are the cross-module interfaces users consumes; internal/app wires them (no-ops
// until their module is merged).
type Providers struct {
	// Accounts is the auth module (auth.Module.Accounts).
	Accounts     authport.Accounts
	BanList      biz.BanList
	Photos       biz.Photos
	Entitlements biz.Entitlements
	AdminIndex   biz.AdminUserIndex
	// ExportSources add other modules' files to the data export.
	ExportSources []biz.ExportSource
}

// Module is the users module.
type Module struct {
	svc  *biz.Service
	http *usershttp.Handler
	log  *slog.Logger
}

const (
	retryAttempts = 10
	retryBackoff  = time.Minute
	exportTries   = 3
)

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	interval := time.Duration(d.Config.Users.LocationMinIntervalS) * time.Second
	svc := biz.New(biz.Deps{
		Settings: biz.Settings{
			LocationMinInterval: interval, BanListSecret: d.Config.Moderation.BanListSecret, PublicWebURL: d.Config.PublicWebURL,
		},
		Store: storage.New(d.DB), Log: d.Log.With("module", "users"), Clock: d.Clock, Cache: d.Cache,
		Limiter: d.RateLimit, Events: d.Events, Jobs: d.Jobs, Uploads: d.Uploads, Audit: d.Audit, Analytics: d.Analytics,
		Accounts: p.Accounts, BanList: p.BanList, Photos: p.Photos, Entitlements: p.Entitlements,
		Mail: templates.New(d.Mailer), Geocoding: geocoding.New(), ExportSources: p.ExportSources, AdminIndex: p.AdminIndex,
	})
	return &Module{svc: svc, http: usershttp.New(svc, d.Guards, p.Accounts, d.RateLimit), log: d.Log}
}

// Register adds the operations to the /v1 group.
func (m *Module) Register(api huma.API) { m.http.Register(api) }

// Jobs binds the purge, the Apple revoke, the data export and the hourly sweeps.
func (m *Module) Jobs(r queue.Registry) {
	retry := []queue.HandlerOption{queue.WithAttempts(retryAttempts), queue.WithBackoff(retryBackoff)}
	r.Register(model.JobPurgeAccount, func(ctx context.Context, j queue.Job) error { return m.svc.RunPurge(ctx, j.Payload) }, retry...)
	r.Register(model.JobRevokeAppleGrant, func(ctx context.Context, j queue.Job) error { return m.svc.RunAppleRevoke(ctx, j.Payload) }, retry...)
	r.Register(model.JobBuildDataExport, func(ctx context.Context, j queue.Job) error {
		return m.svc.RunBuildDataExport(ctx, j, exportTries)
	}, queue.WithAttempts(exportTries))
	r.Register(model.JobPurgeSweep, func(ctx context.Context, j queue.Job) error { return m.svc.RunPurgeSweep(ctx, j.Payload) })
	r.Register(model.JobExportExpiry, func(ctx context.Context, j queue.Job) error { return m.svc.RunExportExpiry(ctx, j.Payload) })
	for _, s := range []string{model.JobPurgeSweep, model.JobExportExpiry} {
		if err := r.Schedule(s, "0 * * * *", s, nil); err != nil {
			m.log.Error("users: schedule not registered", "job", s, "err", err)
		}
	}
	// gen:jobs
}

// Members is the member lookup other modules use.
func (m *Module) Members() port.Members { return m.svc }

// Passports is the passport cities other modules show.
func (m *Module) Passports() port.Passports { return m.svc }

// Directory is the admin member search (admin.WithUserDirectory).
func (m *Module) Directory() adminport.UserDirectory { return m.svc }

// DetailSections are the users sections of the admin member detail (admin.WithUserDetailSections).
func (m *Module) DetailSections() []adminport.UserDetailSection {
	return []adminport.UserDetailSection{
		section{name: "account", shape: biz.AdminAccountInfo{}, load: m.svc.AdminAccount},
		section{name: "member", shape: biz.AdminMemberInfo{}, load: m.svc.AdminMember},
		section{name: "sessions", shape: []biz.AdminSessionInfo{}, load: m.svc.AdminSessions},
	}
}

// Metrics is the dashboard source of the member counts (admin.WithMetricSources).
func (m *Module) Metrics() adminport.MetricSource { return metrics{svc: m.svc} }

type section struct {
	name  string
	shape any
	load  func(ctx context.Context, userID string, canSeePrivate bool) (any, error)
}

func (s section) Name() string { return s.name }

func (s section) Shape() any { return s.shape }

func (s section) Load(ctx context.Context, userID string, canSeePrivate bool) (any, error) {
	return s.load(ctx, userID, canSeePrivate)
}

type metrics struct{ svc *biz.Service }

func (metrics) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{
		enum.AdminMetricDau, enum.AdminMetricWau, enum.AdminMetricMau, enum.AdminMetricSignUps, enum.AdminMetricOnboardingCompletions,
	}
}

func (m metrics) Compute(ctx context.Context, day adminport.MetricDay, snapshots bool) ([]adminport.MetricValue, error) {
	return m.svc.MemberMetrics(ctx, day, snapshots)
}
