// Package subscriptions is the paid plans (subscriptions.md): App Store and Google Play purchase
// verification and server notifications, entitlements (the provider of every module's
// Entitlements), consumables (the Balances of swipes and discovery), promo codes and invites, the
// ACTIVE_SUBSCRIPTIONS / REVENUE admin metrics and the "subscription" member section. Real money
// only goes through the stores (SUMMARY.md principle 7).
package subscriptions

import (
	"context"
	"encoding/json"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/component/queue"
	"api/internal/platform"
	adminport "api/module/admin/port"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
	"api/module/subscriptions/storage"
	subscriptionshttp "api/module/subscriptions/transport/http"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithPassports sets the users module's passport reset (DIS-115).
func WithPassports(p biz.Passports) Option { return func(d *biz.Deps) { d.Passports = p } }

// Module is the subscriptions module.
type Module struct {
	d       biz.Deps
	store   *storage.Store
	ent     *biz.Entitlements
	cons    *biz.Consumables
	subs    *biz.Subscriptions
	refs    *biz.Referrals
	handler *subscriptionshttp.Handler
}

// New builds the module.
func New(d platform.Deps, opts ...Option) *Module {
	bd := biz.Deps{
		Clock: d.Clock, Log: d.Log, Cache: d.Cache, PubSub: d.PubSub, Analytics: d.Analytics, Stores: d.Stores,
		PublicWebURL: d.Config.PublicWebURL,
	}
	for _, opt := range opts {
		opt(&bd)
	}
	store := storage.New(d.DB)
	ent := biz.NewEntitlements(store, bd)
	cons := biz.NewConsumables(store, bd)
	subs := biz.NewSubscriptions(store, bd, ent, cons)
	refs := biz.NewReferrals(store, bd, ent)
	return &Module{
		d: bd, store: store, ent: ent, cons: cons, subs: subs, refs: refs,
		handler: &subscriptionshttp.Handler{
			Subscriptions: subs, Consumables: cons, Promos: biz.NewPromoCodes(store, bd, ent, d.Audit), Referrals: refs,
			Guards: d.Guards, Log: d.Log,
		},
	}
}

// Register adds the operations under /v1/subscriptions and /v1/admin/promo-codes.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// RegisterGin mounts the store webhooks under /v1/webhooks.
func (m *Module) RegisterGin(r gin.IRouter) { m.handler.RegisterWebhooks(r) }

// Jobs registers the expiry sweep (SUB-15), the reconciliation (SUB-14) and the referral
// settlement (SUB-33), and starts the purge listener (ACC-61).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobExpirySweep, func(ctx context.Context, _ queue.Job) error {
		_, err := m.subs.SweepExpired(ctx)
		return err
	})
	r.Register(model.JobReconcile, func(ctx context.Context, _ queue.Job) error {
		_, err := m.subs.Reconcile(ctx)
		return err
	})
	r.Register(model.JobReferralsSettle, func(ctx context.Context, _ queue.Job) error {
		_, err := m.refs.SettleDue(ctx)
		return err
	})
	_ = r.Schedule("subscriptions-expiry-sweep", model.CronExpirySweep, model.JobExpirySweep, nil)
	_ = r.Schedule("subscriptions-reconcile", model.CronReconcile, model.JobReconcile, nil)
	_ = r.Schedule("subscriptions-referrals-settle", model.CronReferralsSettle, model.JobReferralsSettle, nil)
	if _, ok := r.(queue.Queue); ok {
		go m.listen(context.Background())
	}
	// gen:jobs
}

// listen removes a purged member's subscription data (ACC-61).
func (m *Module) listen(ctx context.Context) {
	sub, err := m.d.PubSub.Subscribe(ctx, model.TopicUserPurged)
	if err != nil {
		m.d.Log.Error("subscriptions: subscribe failed", "topic", model.TopicUserPurged, "err", err)
		return
	}
	for msg := range sub.C() {
		var e struct {
			UserID string `json:"userId"`
		}
		if json.Unmarshal(msg.Payload, &e) != nil || e.UserID == "" {
			continue
		}
		if err := biz.Purge(ctx, m.store, m.ent, e.UserID); err != nil {
			m.d.Log.Error("subscriptions: purge failed", "user", e.UserID, "err", err)
		}
	}
}

// Entitlements is the plan provider of every module (Has, Quota, PlanOf).
func (m *Module) Entitlements() *biz.Entitlements { return m.ent }

// Balances is the purchased consumables of swipes and discovery (Balance, Spend, Restore).
func (m *Module) Balances() *biz.Consumables { return m.cons }

// MetricSource is ACTIVE_SUBSCRIPTIONS and REVENUE of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource { return biz.NewMetrics(m.store, m.d) }

// UserDetailSection is the "subscription" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection { return biz.NewSection(m.store, m.d) }

// PaidUsers is the tier filter of the admin member search.
func (m *Module) PaidUsers() *biz.PaidUsers { return biz.NewPaidUsers(m.store, m.d) }
