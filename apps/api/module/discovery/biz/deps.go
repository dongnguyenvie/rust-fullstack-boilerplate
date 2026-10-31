// Package biz is the discovery module's use cases: the deck and Explore decks (DIS-1..23,
// DIS-130..132), Boosts (DIS-100..105), Top Picks (DIS-120..126) and the own-card preview (PRO-40).
package biz

import (
	"context"
	"log/slog"

	"api/common/clock"
	"api/component/cache"
	"api/component/queue"
	"api/internal/enum"
	"api/module/discovery/port"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
)

// Profiles renders public cards (provided by the profiles module). Members the viewer may not see
// (inactive, blocked pair) are missing from the result.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]profilesport.PublicProfile, error)
}

// Entitlements are the plan values of a member (provided by subscriptions). Quota nil = unlimited.
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
	Quota(ctx context.Context, userID string, kind enum.QuotaKind) (*int, error)
}

// Balances are the purchased consumables (SUB-43, SUB-44; provided by subscriptions). Spend joins
// the transaction ctx carries (common/dbtx); ref dedupes a spend.
type Balances interface {
	Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error)
	Spend(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) (bool, error)
}

// LikePreviews are the blurred main photos of members (MAT-27 blur, provided by photos).
type LikePreviews interface {
	BlurPreview(ctx context.Context, userID string) photosport.LikePreview
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock        clock.Clock
	Log          *slog.Logger
	Cache        cache.Cache
	Jobs         queue.Enqueuer
	Profiles     Profiles
	Entitlements Entitlements
	Balances     Balances
	Previews     LikePreviews
}

// Exclusions merges the providers other modules registered (DIS-3, DIS-10, DIS-42).
type Exclusions struct {
	providers []port.ExclusionProvider
	likers    []port.LikerProvider
}

// NewExclusions collects providers; a value that is also a port.LikerProvider feeds the boosts.
func NewExclusions(providers ...port.ExclusionProvider) *Exclusions {
	e := &Exclusions{}
	for _, p := range providers {
		e.Add(p)
	}
	return e
}

// Add registers one more provider.
func (e *Exclusions) Add(p port.ExclusionProvider) {
	e.providers = append(e.providers, p)
	if l, ok := p.(port.LikerProvider); ok {
		e.likers = append(e.likers, l)
	}
}

// ExcludedUserIDs is every id a provider excludes, deduplicated.
func (e *Exclusions) ExcludedUserIDs(ctx context.Context, viewerID string) ([]string, error) {
	var lists [][]string
	for _, p := range e.providers {
		ids, err := p.ExcludedUserIDs(ctx, viewerID)
		if err != nil {
			return nil, err
		}
		lists = append(lists, ids)
	}
	return unique(lists...), nil
}

// LikedViewerIDs are the unswiped likers of the viewer.
func (e *Exclusions) LikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return e.collectLikers(func(l port.LikerProvider) ([]string, error) { return l.LikedViewerIDs(ctx, viewerID) })
}

// SuperLikedViewerIDs are the unswiped super likers of the viewer, newest first.
func (e *Exclusions) SuperLikedViewerIDs(ctx context.Context, viewerID string) ([]string, error) {
	return e.collectLikers(func(l port.LikerProvider) ([]string, error) { return l.SuperLikedViewerIDs(ctx, viewerID) })
}

func (e *Exclusions) collectLikers(f func(port.LikerProvider) ([]string, error)) ([]string, error) {
	var lists [][]string
	for _, l := range e.likers {
		ids, err := f(l)
		if err != nil {
			return nil, err
		}
		lists = append(lists, ids)
	}
	return unique(lists...), nil
}

// unique concatenates lists keeping the first occurrence of each id, in order.
func unique(lists ...[]string) []string {
	seen := map[string]bool{}
	out := []string{}
	for _, list := range lists {
		for _, id := range list {
			if !seen[id] {
				seen[id] = true
				out = append(out, id)
			}
		}
	}
	return out
}
