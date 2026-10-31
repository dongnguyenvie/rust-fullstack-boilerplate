// Package admin is the admin console backend: staff sign-in (password + TOTP), sessions, RBAC,
// admin accounts, the audit log, the metrics dashboard and the member console (plan HF-2.5).
package admin

import (
	"context"
	"fmt"
	"html"

	"github.com/danielgtaylor/huma/v2"

	"api/component/mailer"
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
}

// New builds the module and binds its token validator to the admin guard.
func New(d platform.Deps, opts ...Option) *Module {
	var o options
	for _, opt := range opts {
		opt(&o)
	}
	store := storage.New(d.DB)
	bd := biz.Deps{Hasher: d.Hasher, Tokens: d.Tokens, Cipher: d.Cipher, Audit: d.Audit, Clock: d.Clock, Log: d.Log}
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
		handler: &adminhttp.Handler{
			Auth:     auth,
			Accounts: biz.NewAccounts(store, inviteMail{mailer: d.Mailer, webURL: d.Config.PublicWebURL}, bd),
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
}

// inviteMail sends the admin invitation (mail `admin-invite`).
// TODO(HF-2.4): render the packages/email template once the email module is merged.
type inviteMail struct {
	mailer mailer.Mailer
	webURL string
}

func (m inviteMail) SendInvite(ctx context.Context, to, role, temporaryPassword string) error {
	url := m.webURL + "/admin"
	body := fmt.Sprintf(
		"<p>You were invited to the Heart Flint admin console as <b>%s</b>.</p>"+
			"<p>Sign in at <a href=%q>%s</a> with the temporary password <code>%s</code>. You will be asked to change it.</p>",
		html.EscapeString(role), url, html.EscapeString(url), html.EscapeString(temporaryPassword))
	return m.mailer.Send(ctx, mailer.Message{
		To: []string{to}, Subject: "Your Heart Flint admin account", HTML: body,
		Text: fmt.Sprintf("You were invited to the Heart Flint admin console as %s. Sign in at %s with the temporary password %s and change it.", role, url, temporaryPassword),
	})
}
