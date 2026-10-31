// Package admin is the admin console backend: staff sign-in (password + TOTP), sessions, RBAC,
// admin accounts, the audit log, the metrics dashboard and the member console (plan HF-2.5).
package admin

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/platform"
	"api/module/admin/biz"
	"api/module/admin/model"
	"api/module/admin/port"
	"api/module/admin/storage"
	adminhttp "api/module/admin/transport/http"
)

// Option wires what other modules provide.
type Option func(*options)

type options struct {
	sources  []port.MetricSource
	users    port.UserDirectory
	sections []port.UserDetailSection
}

// WithMetricSources adds the providers of the dashboard counts.
func WithMetricSources(s ...port.MetricSource) Option {
	return func(o *options) { o.sources = append(o.sources, s...) }
}

// WithUserDirectory sets the member search provider.
func WithUserDirectory(u port.UserDirectory) Option { return func(o *options) { o.users = u } }

// WithUserDetailSections adds sections to the member detail page.
func WithUserDetailSections(s ...port.UserDetailSection) Option {
	return func(o *options) { o.sections = append(o.sections, s...) }
}

// Module is the admin module.
type Module struct {
	handler    *adminhttp.Handler
	aggregator *biz.Aggregator
	store      *storage.Store
	log        *slog.Logger
}

// New builds the module and binds its token validator to the admin guard.
func New(d platform.Deps, opts ...Option) *Module {
	var o options
	for _, opt := range opts {
		opt(&o)
	}
	store := storage.New(d.DB)
	bd := biz.Deps{Hasher: d.Hasher, Tokens: d.Tokens, Cipher: d.Cipher, Audit: d.Audit, Clock: d.Clock, Log: d.Log, Tx: store}
	auth := biz.NewAuth(store, bd)
	d.Guards.BindAdmin(auth)

	metrics, err := biz.NewMetrics(store, bd)
	if err != nil {
		panic(fmt.Sprintf("admin: %v", err))
	}
	aggregator, err := biz.NewAggregator(store, o.sources, bd)
	if err != nil {
		panic(fmt.Sprintf("admin: %v", err))
	}
	return &Module{
		aggregator: aggregator,
		store:      store,
		log:        d.Log,
		handler: &adminhttp.Handler{
			Auth:     auth,
			Accounts: biz.NewAccounts(store, inviteMail{mails: templates.New(d.Mailer), webURL: d.Config.PublicWebURL}, bd),
			Audit:    biz.NewAuditLog(store),
			Metrics:  metrics,
			Users:    biz.NewUsers(o.users, o.sections),
			Guards:   d.Guards,
			Limiter:  d.RateLimit,
		},
	}
}

// Register adds the operations under /v1/admin.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs binds the nightly metrics aggregation (ADM-41) and the backfill (ADM-42).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobMetricsDaily, func(ctx context.Context, _ queue.Job) error {
		return m.aggregator.RunDaily(ctx)
	})
	r.Register(model.JobMetricsBackfill, func(ctx context.Context, j queue.Job) error {
		return m.aggregator.Backfill(ctx, backfillDays(j.Payload))
	})
	_ = r.Schedule("admin-metrics-daily", model.CronMetricsDaily, model.JobMetricsDaily, nil)
	// ADM-42: an empty daily_metrics at start-up queues one backfill. Only a registry that is a
	// real queue enqueues (the OpenAPI export binds a no-op one and has no database).
	if q, ok := r.(queue.Enqueuer); ok {
		m.enqueueInitialBackfill(q)
	}
	// gen:jobs
}

// enqueueInitialBackfill queues the 90-day backfill once when no daily_metrics row exists; the
// job id dedupes concurrent start-ups while the job waits.
func (m *Module) enqueueInitialBackfill(q queue.Enqueuer) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	empty, err := m.store.MetricsEmpty(ctx)
	if err != nil {
		m.log.Warn("admin: metrics backfill check failed", "err", err)
		return
	}
	if !empty {
		return
	}
	payload, _ := json.Marshal(map[string]int{"days": model.MetricsBackfillDays})
	if _, err := q.Enqueue(ctx, model.JobMetricsBackfill, payload, queue.WithID("admin-metrics-backfill-initial")); err != nil {
		m.log.Warn("admin: metrics backfill enqueue failed", "err", err)
	}
}

// inviteMail sends the admin invitation (template `admin-invite`).
type inviteMail struct {
	mails  *templates.Mailer
	webURL string
}

func (m inviteMail) SendInvite(ctx context.Context, to, role, temporaryPassword string) error {
	return m.mails.Send(ctx, "admin-invite", to, templates.Data{
		"role": role, "temporaryPassword": temporaryPassword, "signInUrl": m.webURL + "/admin",
	})
}
