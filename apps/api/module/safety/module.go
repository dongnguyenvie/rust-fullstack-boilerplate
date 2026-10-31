// Package safety is block, report with evidence, auto-hide, the automatic flags and contact
// blocking (safety.md, SAF-*) (plan HF-3.4). It owns the tables blocks, reports, report_snapshots,
// user_flags, offensive_send_confirmations and the contact_* tables; moderation resolves reports
// and flags through its port.
package safety

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/safety/biz"
	"api/module/safety/model"
	"api/module/safety/port"
	"api/module/safety/storage"
	safetyhttp "api/module/safety/transport/http"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Members checks, reads and moves the member status (users).
	Members biz.Members
	// MatchEnder ends a pair's match on a block or report (matches).
	MatchEnder biz.MatchEnder
	// EndedMatches lists the matches that ended, for past contacts (matches).
	EndedMatches biz.EndedMatches
	// Snapshots are the profile text and photos kept as evidence (profiles, photos).
	Snapshots biz.Snapshots
	// Cards are the public cards of past contacts (profiles, photos).
	Cards biz.Cards
	// IdentitySource is the phone and email identities of members (users).
	IdentitySource biz.IdentitySource
	// Conversations are the conversations and messages kept as evidence (chats).
	Conversations biz.Conversations
	// Objects copies evidence objects inside the bucket.
	Objects biz.Objects
	// Swipes are the like statistics of the like-ratio check (swipes).
	Swipes biz.Swipes
}

// Module is the safety module.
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
			Events: d.Events, Limiter: d.RateLimit, Clock: d.Clock, Log: d.Log, Pepper: d.Config.Moderation.ContactBlockPepper,
			Members: p.Members, MatchEnder: p.MatchEnder, EndedMatches: p.EndedMatches, Snapshots: p.Snapshots, Cards: p.Cards,
			IdentitySource: p.IdentitySource, Conversations: p.Conversations, Objects: p.Objects, Swipes: p.Swipes,
		},
	}
}

// Register adds the operations under /v1/safety.
func (m *Module) Register(api huma.API) {
	(&safetyhttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs registers the nightly like-ratio check (04:00), the "Send anyway" retention purge and the
// listener of users.purged (ENG-474).
func (m *Module) Jobs(r queue.Registry) {
	nightly := biz.NewNightlyLikeRatio(biz.NewCheckLikeRatio(m.store, biz.NewRaiseFlag(m.store, m.deps), m.deps), m.deps)
	r.Register(model.JobNightlyLikeRatio, func(ctx context.Context, _ queue.Job) error { return nightly.Run(ctx) })
	purge := biz.NewPurgeSentAnyway(m.store, m.deps)
	r.Register(model.JobPurgeSentAnyway, func(ctx context.Context, _ queue.Job) error { return purge.Run(ctx) })
	_ = r.Schedule(model.ScheduleNightlyLikeRatio, model.CronNightlyLikeRatio, model.JobNightlyLikeRatio, nil)
	_ = r.Schedule(model.SchedulePurgeSentAnyway, model.CronPurgeSentAnyway, model.JobPurgeSentAnyway, nil)

	gone := biz.NewPurgeMember(m.store)
	events.Listen(r, model.Lane, usersport.TopicPurged, func(ctx context.Context, ev model.UserLifecycle) error {
		if ev.UserID == "" {
			return nil
		}
		return gone.Run(ctx, ev.UserID)
	})
	// gen:jobs
}

// Port is what other modules receive.
func (m *Module) Port() *port.Adapter {
	raise := biz.NewRaiseFlag(m.store, m.deps)
	flags := biz.NewRateFlags(raise)
	return port.New(port.Cases{
		Reads:      biz.NewBlockReads(m.store),
		Excluded:   biz.NewContactExcluded(m.store, biz.NewContactIndex(m.store, m.deps)),
		Raise:      raise,
		Resolve:    biz.NewResolveFlag(m.store, m.deps),
		SwipeCheck: biz.NewSwipeCheck(m.store, flags, m.deps),
		LikeRatio:  biz.NewCheckLikeRatio(m.store, raise, m.deps),
		RateFlags:  flags,
		SentAnyway: biz.NewSentAnyway(m.store, raise, m.deps),
		AutoHidden: biz.NewAutoHiddenIDs(m.store),
	})
}

// Export is the blocks and reports the member made, for the data export (ACC-141).
func (m *Module) Export(ctx context.Context, userID string) (biz.Export, error) {
	return biz.NewExportMember(m.store).Run(ctx, userID)
}
