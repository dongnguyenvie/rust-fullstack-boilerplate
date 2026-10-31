// Package biz is the discovery module's use cases, one file each: the deck and Explore decks
// (DIS-1..23, DIS-130..132), the own-card preview (PRO-40), Top Picks (DIS-120..126) and Boosts
// (DIS-100..105). The shared steps are unexported helpers: the viewer, the candidate scan, the deck
// order, the served set, the Boost status and the Top Picks maker.
package biz

import (
	"context"
	"log/slog"

	"api/common/clock"
	"api/component/cache"
	"api/component/queue"
	"api/module/discovery/port"
)

// Store is the discovery storage: every use case's store (storage.Store implements it).
type Store interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	DeckStore
	BoostStatusStore
	ActivateBoostStore
	DismissBoostSummaryStore
	TopPicksStore
	RunTopPicksStore
	OnUserPurgedStore
	// gen:store
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock clock.Clock
	Log   *slog.Logger
	Cache cache.Cache
	Jobs  queue.Enqueuer

	Members           Members
	Profiles          Profiles
	CandidateProfiles CandidateProfiles
	Photos            CandidatePhotos
	Entitlements      Entitlements
	Holders           FeatureHolders
	Balances          Balances
	Previews          LikePreviews
	Likes             LikesReceived
	// Exclusions name the members a viewer never sees again (swipes, matches: DIS-3).
	Exclusions []port.ExclusionProvider
	// Likers are the viewer's unswiped likers and super likers (swipes: DIS-10, DIS-42).
	Likers port.LikerProvider
}
