package biz

import "context"

// PartnersStore is what the partner read needs from storage.
type PartnersStore interface {
	// Partners is everyone the viewer ever matched, active or ended (the likes-you cap).
	Partners(ctx context.Context, viewerID string) ([]string, error)
}

// Partners is DIS-3, MAT-6: matched members, including ended matches, never come back in the deck.
type Partners struct{ store SwipesReadsStore }

// NewPartners returns the read.
func NewPartners(store SwipesReadsStore, _ Deps) *Partners { return &Partners{store: store} }

// Run is the members among candidateIDs the viewer ever matched: one pair lookup for the page.
func (u *Partners) Run(ctx context.Context, viewerID string, candidateIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(candidateIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.WithPartners(ctx, viewerID, candidateIDs)
	for _, m := range rows {
		out[m.Other(viewerID)] = true
	}
	return out, err
}
