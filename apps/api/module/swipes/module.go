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
	"api/middleware"
	discoveryport "api/module/discovery/port"
	"api/module/swipes/biz"
	"api/module/swipes/model"
	"api/module/swipes/port"
	"api/module/swipes/storage"
	swipeshttp "api/module/swipes/transport/http"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Profiles renders public cards (profiles).
	Profiles biz.Profiles
	// Blocks reports blocked pairs (safety).
	Blocks biz.Blocks
	// Entitlements are the plan values (subscriptions).
	Entitlements biz.Entitlements
	// Balances are the purchased super likes (subscriptions).
	Balances biz.Balances
	// Guard is the hard swipe rate limit (safety).
	Guard biz.SwipeGuard
	// Matcher creates matches in the swipe transaction (matches).
	Matcher biz.Matcher
	// Members reads a swiper or a target and who is ACTIVE (users).
	Members biz.Members
	// DemoMembers leaves demo members out of the SWIPES metric (users).
	DemoMembers biz.DemoMembers
	// Photos counts a target's approved photos (photos).
	Photos biz.Photos
	// Matches tells which sent likes already matched (matches).
	Matches biz.PairMatches
}

// Module is the swipes module.
type Module struct {
	store  *storage.Store
	deps   biz.Deps
	guards *middleware.Guards
}

// New builds the module.
func New(d platform.Deps, p Providers) *Module {
	return &Module{
		store:  storage.New(d.DB),
		guards: d.Guards,
		deps: biz.Deps{
			Clock: d.Clock, Log: d.Log, Events: d.Events,
			Profiles: p.Profiles, Blocks: p.Blocks, Entitlements: p.Entitlements, Balances: p.Balances,
			Guard: p.Guard, Matcher: p.Matcher, Members: p.Members, DemoMembers: p.DemoMembers,
			Photos: p.Photos, Matches: p.Matches,
		},
	}
}

// Register adds the operations under /v1/swipes.
func (m *Module) Register(api huma.API) {
	(&swipeshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs registers the purge listener (ACC-61); swipes has no job of its own.
func (m *Module) Jobs(r queue.Registry) {
	events.Listen(r, model.Lane, usersport.TopicPurged, biz.NewOnUserPurged(m.store, m.deps).Run)
	// gen:jobs
}

// Deck is the deck exclusion and boosts provider for discovery.
func (m *Module) Deck() discoveryport.ExclusionProvider {
	return biz.NewDeck(m.store, m.deps)
}

// Reads are the swipe reads of safety and the notifications push gate.
func (m *Module) Reads() *port.Reads { return port.NewReads(m.store) }

// Export is the swipes part of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) ([]biz.ExportSwipe, error) {
	return biz.NewExport(m.store, m.deps).Run(ctx, userID)
}
