// Package matches is mutual-like matches, likes-you, unmatch, expiring matches and the match
// realtime events (MAT-1..65). It provides the swipes matcher (swipes port.Matcher), the matched
// deck exclusion and the MATCHES admin metric; its `matches` lane runs the expiries. It is the
// reference module (ENG-350): `pnpm gen api:module` writes this shape.
package matches

import (
	"context"
	"encoding/json"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	adminport "api/module/admin/port"
	chatsport "api/module/chats/port"
	discoveryport "api/module/discovery/port"
	"api/module/matches/biz"
	"api/module/matches/model"
	matchesport "api/module/matches/port"
	"api/module/matches/storage"
	matcheshttp "api/module/matches/transport/http"
	swipesport "api/module/swipes/port"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Profiles renders public cards (profiles).
	Profiles biz.Profiles
	// Blocks reports blocked pairs (safety).
	Blocks biz.Blocks
	// Likes reads the reverse like of a mutual like (swipes).
	Likes biz.Likes
	// Likers are the members who liked the viewer (swipes).
	Likers biz.Likers
	// ActiveMembers filters likes-you to ACTIVE members (users).
	ActiveMembers biz.ActiveMembers
	// DemoMembers leaves demo members out of the MATCHES metric (users).
	DemoMembers biz.DemoMembers
	// Entitlements are the plan values (subscriptions).
	Entitlements biz.Entitlements
	// Previews are the blurred likes-you tiles (photos).
	Previews biz.LikePreviews
	// Conversations report a match's first message (chats).
	Conversations biz.Conversations
}

// Module is the matches module.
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
			Clock: d.Clock, Log: d.Log, Events: d.Events, Jobs: d.Jobs, Analytics: d.Analytics,
			Announce: matcheshttp.NewAnnouncer(d.Realtime, d.Log),
			Profiles: p.Profiles, Blocks: p.Blocks, Likes: p.Likes, Likers: p.Likers,
			ActiveMembers: p.ActiveMembers, DemoMembers: p.DemoMembers, Entitlements: p.Entitlements,
			Previews: p.Previews, Conversations: p.Conversations,
		},
	}
}

// Register adds the operations under /v1/matches and /v1/likes-you.
func (m *Module) Register(api huma.API) {
	(&matcheshttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the `matches` lane (MAT-62: the expiry at expires_at and the hourly sweep) and the
// listeners: deletion and purge end the member's matches (MAT-33), the first message keeps a
// match (MAT-61).
func (m *Module) Jobs(r queue.Registry) {
	expire := biz.NewExpireMatch(m.store, m.deps)
	r.Register(model.JobExpire, func(ctx context.Context, j queue.Job) error {
		var p model.ExpireJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		_, err := expire.Run(ctx, p)
		return err
	})
	r.Register(model.JobExpirySweep, func(ctx context.Context, _ queue.Job) error {
		_, err := expire.Sweep(ctx)
		return err
	})
	_ = r.Schedule(model.ScheduleExpirySweep, model.CronExpirySweep, model.JobExpirySweep, nil)
	gone := biz.NewOnUserGone(m.store, m.deps)
	events.Listen(r, model.Lane, usersport.TopicDeleted, gone.Run)
	events.Listen(r, model.Lane, usersport.TopicPurged, gone.Run)
	events.Listen(r, model.Lane, chatsport.TopicMessageSent, biz.NewOnMessageSent(m.store, m.deps).Run)
	// gen:jobs
}

// Matcher is match creation for the swipes module.
func (m *Module) Matcher() swipesport.Matcher { return biz.NewCreateMatch(m.store, m.deps) }

// Deck is the matched-members exclusion for discovery.
func (m *Module) Deck() discoveryport.ExclusionProvider {
	return matchesport.NewDeck(biz.NewPartners(m.store, m.deps))
}

// Ender ends matches for the modules that do (moderation bans).
func (m *Module) Ender() *biz.EndMatch { return biz.NewEndMatch(m.store, m.deps) }

// Port is the matches port (safety, the notifications push gate).
func (m *Module) Port() *matchesport.Adapter {
	return matchesport.New(biz.NewMatchState(m.store, m.deps), biz.NewEndMatch(m.store, m.deps))
}

// MetricSource is the MATCHES metric of the admin dashboard.
func (m *Module) MetricSource() adminport.MetricSource {
	return matchesport.NewMetrics(biz.NewAdminCounts(m.store, m.deps))
}

// UserDetailSection is the "matches" section of the admin member page.
func (m *Module) UserDetailSection() adminport.UserDetailSection {
	return matchesport.NewSection(biz.NewAdminCounts(m.store, m.deps))
}

// Export is the matches part of the member's data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) ([]biz.ExportMatch, error) {
	return biz.NewExport(m.store, m.deps).Run(ctx, userID)
}
