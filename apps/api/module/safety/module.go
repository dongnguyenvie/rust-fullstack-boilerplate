// Package safety is block, report with evidence, auto-hide, the automatic flags and contact
// blocking (safety.md, SAF-*) (plan HF-3.4).
package safety

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/module/safety/biz"
	"api/module/safety/model"
	"api/module/safety/port"
	"api/module/safety/storage"
	safetyhttp "api/module/safety/transport/http"
	usersport "api/module/users/port"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithMembers sets the users and profiles modules.
func WithMembers(m biz.Members) Option { return func(d *biz.Deps) { d.Members = m } }

// WithMatches sets the matches module.
func WithMatches(m biz.Matches) Option { return func(d *biz.Deps) { d.Matches = m } }

// WithConversations sets the chats module.
func WithConversations(c biz.Conversations) Option { return func(d *biz.Deps) { d.Conversations = c } }

// WithObjects sets the object copy of the bucket.
func WithObjects(o biz.Objects) Option { return func(d *biz.Deps) { d.Objects = o } }

// WithSwipes sets the swipes module.
func WithSwipes(s biz.Swipes) Option { return func(d *biz.Deps) { d.Swipes = s } }

// Module is the safety module.
type Module struct {
	svc     *biz.Service
	handler *safetyhttp.Handler
	port    *port.Adapter
}

// New builds the module.
func New(d platform.Deps, opts ...Option) *Module {
	bd := biz.Deps{
		Store: storage.New(d.DB), Events: d.Events, Limiter: d.RateLimit, Clock: d.Clock, Log: d.Log,
		Pepper: d.Config.Moderation.ContactBlockPepper,
	}
	for _, opt := range opts {
		opt(&bd)
	}
	svc := biz.New(bd)
	return &Module{svc: svc, handler: &safetyhttp.Handler{Svc: svc, Guards: d.Guards}, port: port.New(svc)}
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter { return m.port }

// Register adds the operations.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs registers the nightly like-ratio check (04:00), the "Send anyway" retention purge and the
// listener of users.purged (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	r.Register(model.JobNightlyLikeRatio, func(ctx context.Context, _ queue.Job) error { return m.svc.NightlyLikeRatio(ctx) })
	r.Register(model.JobPurgeSentAnyway, func(ctx context.Context, _ queue.Job) error { return m.svc.PurgeSentAnyway(ctx) })
	_ = r.Schedule(model.ScheduleNightlyLikeRatio, model.CronNightlyLikeRatio, model.JobNightlyLikeRatio, nil)
	_ = r.Schedule(model.SchedulePurgeSentAnyway, model.CronPurgeSentAnyway, model.JobPurgeSentAnyway, nil)

	events.Listen(r, model.Lane, usersport.TopicPurged, func(ctx context.Context, ev model.UserLifecycle) error {
		if ev.UserID == "" {
			return nil
		}
		return m.svc.PurgeMember(ctx, ev.UserID)
	})
	// gen:jobs
}
