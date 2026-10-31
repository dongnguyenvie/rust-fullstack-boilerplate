package biz

import (
	"context"

	"api/module/matches/model"
)

// SwipesReadsStore is what the swipes reads need from storage.
type SwipesReadsStore interface {
	// WithPartners are the matches of viewerID with any of others, active or ended (one query).
	WithPartners(ctx context.Context, viewerID string, others []string) ([]model.Match, error)
}

// SwipesReads answers the swipes module's match reads (the swipes port of matches).
type SwipesReads struct{ store SwipesReadsStore }

// NewSwipesReads returns the reads.
func NewSwipesReads(store SwipesReadsStore, _ Deps) *SwipesReads { return &SwipesReads{store: store} }

// MatchedAmong is the set of otherIDs viewerID has a match with, active or ended.
func (u *SwipesReads) MatchedAmong(ctx context.Context, viewerID string, otherIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(otherIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.WithPartners(ctx, viewerID, otherIDs)
	for _, m := range rows {
		out[m.Other(viewerID)] = true
	}
	return out, err
}
