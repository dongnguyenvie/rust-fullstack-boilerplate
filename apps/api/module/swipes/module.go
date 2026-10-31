// Package swipes is like, pass, super like, the allowances, rewind and sent likes (DIS-25..55,
// SUB-40). Match creation is the matches module's (port.Matcher); it provides the swiped deck
// exclusion and the liked / super-liked deck boosts to discovery, and the SWIPES admin metric.
package swipes

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	adminport "api/module/admin/port"
	discoveryport "api/module/discovery/port"
	"api/module/swipes/biz"
	"api/module/swipes/model"
	"api/module/swipes/port"
	"api/module/swipes/storage"
	swipeshttp "api/module/swipes/transport/http"
	usersport "api/module/users/port"
)

// Option wires what other modules provide.
type Option func(*biz.Deps)

// WithProviders sets the providers of other modules (profiles, safety, subscriptions).
func WithProviders(p biz.Profiles, b biz.Blocks, e biz.Entitlements, bal biz.Balances, g biz.SwipeGuard) Option {
	return func(d *biz.Deps) { d.Profiles, d.Blocks, d.Entitlements, d.Balances, d.Guard = p, b, e, bal, g }
}

// WithMatcher sets match creation (the matches module).
func WithMatcher(m port.Matcher) Option { return func(d *biz.Deps) { d.Matcher = m } }

// Module is the swipes module.
type Module struct {
	handler *swipeshttp.Handler
	store   *storage.Store
	d       biz.Deps
}

// New builds the module.
func New(d platform.Deps, opts ...Option) *Module {
	bd := biz.Deps{Clock: d.Clock, Log: d.Log, Events: d.Events}
	for _, opt := range opts {
		opt(&bd)
	}
	store := storage.New(d.DB)
	limits := biz.NewLimits(store, bd)
	return &Module{
		store: store,
		d:     bd,
		handler: &swipeshttp.Handler{
			Swipes: biz.NewSwipes(store, limits, bd), Rewinds: biz.NewRewinds(store, limits, bd),
			SentLikes: biz.NewSentLikes(store, bd), Limits: limits, Guards: d.Guards,
		},
	}
}

// Register adds the operations under /v1/swipes.
func (m *Module) Register(api huma.API) { m.handler.Register(api) }

// Jobs registers the purge listener (ACC-61); swipes has no job of its own.
func (m *Module) Jobs(r queue.Registry) {
	events.Listen(r, model.Lane, usersport.TopicPurged, m.onUserPurged)
	// gen:jobs
}

// Deck is the deck exclusion and boosts provider for discovery.
func (m *Module) Deck() discoveryport.ExclusionProvider { return biz.NewDeck(m.store) }

// Reads are the swipe reads of safety and the notifications push gate.
func (m *Module) Reads() *port.Reads { return port.NewReads(m.store) }

// MetricSource is the SWIPES metric of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource { return biz.NewMetrics(m.store) }

// UserDetailSection is the "swipes" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection { return biz.NewSection(m.store) }

// onUserPurged removes a purged member's swipes, sent and received (ACC-61).
func (m *Module) onUserPurged(ctx context.Context, e model.UserPurgedEvent) error {
	if e.UserID == "" {
		return nil
	}
	return m.store.Purge(ctx, e.UserID)
}
