// Package subscriptions is the paid plans (subscriptions.md): App Store and Google Play purchase
// verification and server notifications, entitlements (the provider of every module's
// Entitlements), consumables (the Balances of swipes and discovery), promo codes and invites, the
// ACTIVE_SUBSCRIPTIONS / REVENUE admin metrics and the "subscription" member section. Real money
// only goes through the stores (SUMMARY.md principle 7).
package subscriptions

import (
	"context"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	adminport "api/module/admin/port"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
	subscriptionsport "api/module/subscriptions/port"
	"api/module/subscriptions/storage"
	subscriptionshttp "api/module/subscriptions/transport/http"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Passports sends a passporting member home when the paid plan ends, DIS-115 (users).
	Passports biz.Passports
	// Accounts reads the account behind a referral and an app account token (users).
	Accounts biz.Accounts
	// Devices tells whether two members shared a device, SUB-35 (auth).
	Devices biz.Devices
	// DemoMembers leaves demo members out of the revenue metrics (users).
	DemoMembers biz.DemoMembers
}

// Module is the subscriptions module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
	ent    *biz.Entitlements
	cons   *biz.Consumables
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	bd := biz.Deps{
		Clock: d.Clock, Log: d.Log, Cache: d.Cache, Events: d.Events, Analytics: d.Analytics, Audit: d.Audit, Stores: d.Stores,
		PublicWebURL: d.Config.PublicWebURL,
		Passports:    p.Passports, Accounts: p.Accounts, Devices: p.Devices, DemoMembers: p.DemoMembers,
	}
	store := storage.New(d.DB)
	return &Module{
		store: store, deps: bd, guards: d.Guards,
		ent: biz.NewEntitlements(store, bd), cons: biz.NewConsumables(store, bd),
	}
}

// Register adds the operations under /v1/subscriptions and /v1/admin/promo-codes.
func (m *Module) Register(api huma.API) { m.handler().Register(api) }

// RegisterGin mounts the store webhooks under /v1/webhooks.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler().RegisterWebhooks(r) }

func (m *Module) handler() *subscriptionshttp.Handler {
	return &subscriptionshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}
}

// Jobs registers the expiry sweep (SUB-15), the reconciliation (SUB-14) and the referral
// settlement (SUB-33), and the purge listener (ACC-61).
func (m *Module) Jobs(r queue.Registry) {
	subs := biz.NewSubscriptions(m.store, m.deps, m.ent, m.cons)
	refs := biz.NewReferrals(m.store, m.deps, m.ent)
	r.Register(model.JobExpirySweep, func(ctx context.Context, _ queue.Job) error {
		_, err := subs.SweepExpired(ctx)
		return err
	})
	r.Register(model.JobReconcile, func(ctx context.Context, _ queue.Job) error {
		_, err := subs.Reconcile(ctx)
		return err
	})
	r.Register(model.JobReferralsSettle, func(ctx context.Context, _ queue.Job) error {
		_, err := refs.SettleDue(ctx)
		return err
	})
	_ = r.Schedule(model.ScheduleExpirySweep, model.CronExpirySweep, model.JobExpirySweep, nil)
	_ = r.Schedule(model.ScheduleReconcile, model.CronReconcile, model.JobReconcile, nil)
	_ = r.Schedule(model.ScheduleReferralsSettle, model.CronReferralsSettle, model.JobReferralsSettle, nil)
	events.Listen(r, model.Lane, usersport.TopicPurged, biz.NewOnUserPurged(m.store, m.ent).Run)
	// gen:jobs
}

// Entitlements is the plan provider of every module (Has, Quota, PlanOf).
func (m *Module) Entitlements() *biz.Entitlements { return m.ent }

// Balances is the purchased consumables of swipes and discovery (Balance, Spend, Restore).
func (m *Module) Balances() *biz.Consumables { return m.cons }

// MetricSource is ACTIVE_SUBSCRIPTIONS and REVENUE of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource { return biz.NewMetrics(m.store, m.deps) }

// UserDetailSection is the "subscription" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection {
	return subscriptionsport.NewSection(biz.NewAdminSection(m.store, m.deps))
}
