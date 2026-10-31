// Package moderation is the moderator queues (reports and flags), warn / suspend / ban /
// restore, member notices, the ban list and appeals (moderation.md, MOD-*). It reads safety's
// reports and flags, admin's staff accounts and users' demo members through their ports, and
// binds auth's ban-list and appeal ports through Port().
package moderation

import (
	"context"
	"encoding/json"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/moderation/biz"
	"api/module/moderation/model"
	"api/module/moderation/port"
	"api/module/moderation/storage"
	moderationhttp "api/module/moderation/transport/http"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Accounts are the status, sessions and identities of members (users, auth).
	Accounts biz.Accounts
	// Reports are the reports and their evidence the queues read and close (safety).
	Reports biz.Reports
	// UserFlags are the automatic flags the flag queue reads and resolves (safety).
	UserFlags biz.UserFlags
	// Staff are the moderators' emails (admin).
	Staff biz.Staff
	// DemoMembers leaves demo members out of the REPORTS and BANS metrics (users).
	DemoMembers biz.DemoMembers
}

// Module is the moderation module.
type Module struct {
	d      platform.Deps
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	cfg := d.Config.Moderation
	store := storage.New(d.DB)
	deps := biz.Deps{
		Clock: d.Clock, Log: d.Log, Events: d.Events, Jobs: d.Jobs, Audit: d.Audit, Cache: d.Cache, Limiter: d.RateLimit,
		Signer: d.Uploads, Mail: templates.New(d.Mailer),
		Config:   biz.Config{BanListSecret: cfg.BanListSecret, PublicWebURL: d.Config.PublicWebURL},
		Accounts: p.Accounts, Reports: p.Reports, Flags: p.UserFlags, Staff: p.Staff, DemoMembers: p.DemoMembers,
	}
	return &Module{d: d, store: store, deps: deps, guards: d.Guards}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter {
	return port.New(port.Cases{
		FindBan: biz.NewFindBan(m.store, m.deps), Offers: biz.NewAppealOffers(m.store, m.deps),
		EndSuspension: biz.NewEndSuspension(m.store, m.deps), DayCounts: biz.NewDayCounts(m.store, m.deps),
		Reports:  m.deps.Reports,
		Sections: moderationhttp.Sections(m.store, m.deps),
	})
}

// Register adds the operations.
func (m *Module) Register(api huma.API) {
	(&moderationhttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the suspension and claim jobs and their schedules (ENG-474); job, schedule and lane
// names never change (ENG-476, ENG-483).
func (m *Module) Jobs(r queue.Registry) {
	ends := biz.NewEndSuspension(m.store, m.deps)
	r.Register(model.JobEndSuspension, func(ctx context.Context, j queue.Job) error {
		var p model.EndSuspensionJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		_, err := ends.Run(ctx, p.UserID, p.ActionID)
		return err
	})
	r.Register(model.JobSweepSuspension, func(ctx context.Context, _ queue.Job) error { return ends.Sweep(ctx) })
	sweepClaims := biz.NewSweepClaims(m.store, m.deps)
	r.Register(model.JobSweepClaims, func(ctx context.Context, _ queue.Job) error { return sweepClaims.Run(ctx) })
	for _, s := range []struct{ id, spec, job string }{
		{model.ScheduleSweepSuspensions, model.CronSweepSuspensions, model.JobSweepSuspension},
		{model.ScheduleSweepClaims, model.CronSweepClaims, model.JobSweepClaims},
	} {
		if err := r.Schedule(s.id, s.spec, s.job, nil); err != nil {
			m.d.Log.Error("moderation: scheduling a job failed", "job", s.job, "err", err)
		}
	}
	// gen:jobs
}
