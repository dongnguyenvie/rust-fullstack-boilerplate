// Package discovery is the card deck (DIS-1..23), the Explore decks (DIS-130..132), Boosts
// (DIS-100..105), Top Picks (DIS-120..126) and the own-card preview (PRO-40). Swipes and matches
// provide deck exclusions (port.ExclusionProvider), swipes the likers (port.LikerProvider); the
// deck reads members, profiles, photos and plans through their modules' batch reads (ENG-567).
package discovery

import (
	"context"
	"encoding/json"

	"github.com/danielgtaylor/huma/v2"

	"api/component/events"
	"api/component/queue"
	"api/internal/platform"
	"api/middleware"
	"api/module/discovery/biz"
	"api/module/discovery/model"
	"api/module/discovery/port"
	"api/module/discovery/storage"
	discoveryhttp "api/module/discovery/transport/http"
	usersport "api/module/users/port"
)

// Providers are what other modules provide (ENG-473, ENG-571); internal/app checks at boot that
// none is nil.
type Providers struct {
	// Members are the viewer, the candidate scan and the Top Picks viewers (users).
	Members biz.Members
	// Profiles render public cards (profiles).
	Profiles biz.Profiles
	// CandidateProfiles are the viewer's settings and the candidates' filters and profiles (profiles).
	CandidateProfiles biz.CandidateProfiles
	// Photos are the candidates' approved photos (photos).
	Photos biz.CandidatePhotos
	// Entitlements are one member's plan values (subscriptions).
	Entitlements biz.Entitlements
	// Holders check a plan feature for a whole candidate set (subscriptions).
	Holders biz.FeatureHolders
	// Balances are the purchased Boosts (subscriptions).
	Balances biz.Balances
	// Previews are the blurred Top Picks tiles (photos).
	Previews biz.LikePreviews
	// Likes count the likes a Boost brought (swipes).
	Likes biz.LikesReceived
	// Exclusions are the deck exclusions (swipes, matches).
	Exclusions []port.ExclusionProvider
	// Likers are the viewer's unswiped likers (swipes).
	Likers port.LikerProvider
}

// Module is the discovery module.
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
			Clock: d.Clock, Log: d.Log, Cache: d.Cache, Jobs: d.Jobs,
			Members: p.Members, Profiles: p.Profiles, CandidateProfiles: p.CandidateProfiles, Photos: p.Photos,
			Entitlements: p.Entitlements, Holders: p.Holders, Balances: p.Balances, Previews: p.Previews,
			Likes: p.Likes, Exclusions: p.Exclusions, Likers: p.Likers,
		},
	}
}

// Register adds the operations under /v1/discovery.
func (m *Module) Register(api huma.API) {
	(&discoveryhttp.Handler{Store: m.store, Deps: m.deps, Guards: m.guards}).Register(api)
}

// Jobs binds the `discovery` lane (DIS-120: the daily Top Picks fan-out and its batches) and the
// purge listener (ACC-61).
func (m *Module) Jobs(r queue.Registry) {
	topPicks := biz.NewRunTopPicks(m.store, m.deps)
	r.Register(model.JobTopPicks, func(ctx context.Context, _ queue.Job) error {
		_, err := topPicks.Run(ctx)
		return err
	})
	r.Register(model.JobTopPicksBatch, func(ctx context.Context, j queue.Job) error {
		var p model.TopPicksBatchJob
		if err := json.Unmarshal(j.Payload, &p); err != nil {
			return queue.Permanent(err)
		}
		topPicks.Batch(ctx, p)
		return nil
	})
	_ = r.Schedule(model.ScheduleTopPicks, model.CronTopPicks, model.JobTopPicks, nil)
	events.Listen(r, model.Lane, usersport.TopicPurged, biz.NewOnUserPurged(m.store).Run)
	// gen:jobs
}
