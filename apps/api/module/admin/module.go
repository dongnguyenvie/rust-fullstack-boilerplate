// Package admin is the admin console backend: staff sign-in (password + TOTP), sessions, RBAC,
// admin accounts, the audit log, the metrics dashboard and the member console (plan HF-2.5).
package admin

import (
	"context"
	"encoding/json"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/component/ratelimit"
	"api/internal/platform"
	"api/middleware"
	"api/module/admin/biz"
	"api/module/admin/model"
	"api/module/admin/port"
	"api/module/admin/storage"
	adminhttp "api/module/admin/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Sources compute the dashboard counts (every module that owns a metric).
	Sources []port.MetricSource
	// Users is the member search of the console (users).
	Users port.UserDirectory
	// Sections are the blocks of a member's detail page, in wiring order (every module that owns
	// member data).
	Sections []port.UserDetailSection
}

// Module is the admin module.
type Module struct {
	store   *storage.Store
	deps    biz.Deps
	guards  *middleware.Guards
	limiter ratelimit.Limiter
}

// New builds the module and binds its token validator to the admin guard.
func New(d platform.Deps, p Providers) *Module {
	store := storage.New(d.DB)
	deps := biz.Deps{
		Hasher: d.Hasher, Tokens: d.Tokens, Cipher: d.Cipher, Audit: d.Audit, Clock: d.Clock, Log: d.Log,
		Mailer:  inviteMail{mails: templates.New(d.Mailer), webURL: d.Config.PublicWebURL},
		Sources: p.Sources, Users: p.Users, Sections: p.Sections,
	}
	d.Guards.BindAdmin(biz.NewValidateToken(store, deps))
	return &Module{store: store, deps: deps, guards: d.Guards, limiter: d.RateLimit}
}

// Register adds the operations under /v1/admin.
func (m *Module) Register(api huma.API) {
	(&adminhttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards, Limiter: m.limiter}).Register(api)
}

// Jobs binds the nightly metrics aggregation (ADM-41) and the backfill (ADM-42).
func (m *Module) Jobs(r queue.Registry) {
	daily := biz.NewMetricsDaily(m.store, m.deps)
	backfill := biz.NewMetricsBackfill(m.store, m.deps)
	r.Register(model.JobMetricsDaily, func(ctx context.Context, _ queue.Job) error {
		return daily.Run(ctx)
	})
	r.Register(model.JobMetricsBackfill, func(ctx context.Context, j queue.Job) error {
		var p model.BackfillJob
		if json.Unmarshal(j.Payload, &p) != nil || p.Days <= 0 {
			p.Days = model.MetricsBackfillDays
		}
		return backfill.Run(ctx, p.Days)
	})
	_ = r.Schedule(model.ScheduleMetricsDaily, model.CronMetricsDaily, model.JobMetricsDaily, nil)
	// ADM-42: an empty daily_metrics at start-up queues one backfill. Only a registry that is a
	// real queue enqueues (the OpenAPI export binds a no-op one and has no database).
	if q, ok := r.(queue.Enqueuer); ok {
		biz.NewInitialBackfill(m.store, m.deps).Run(q)
	}
	// gen:jobs
}
