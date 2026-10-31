package biz

import "context"

// PartnersStore is what the partner read needs from storage.
type PartnersStore interface {
	// Partners is everyone the viewer ever matched, active or ended.
	Partners(ctx context.Context, viewerID string) ([]string, error)
}

// Partners is DIS-3, MAT-6: matched members, including ended matches, never come back in the deck.
type Partners struct{ store PartnersStore }

// NewPartners returns the read.
func NewPartners(store PartnersStore, _ Deps) *Partners { return &Partners{store: store} }

// Run is everyone the viewer ever matched.
func (u *Partners) Run(ctx context.Context, viewerID string) ([]string, error) {
	return u.store.Partners(ctx, viewerID)
}
