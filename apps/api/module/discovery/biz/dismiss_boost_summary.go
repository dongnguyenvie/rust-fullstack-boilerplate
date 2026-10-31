package biz

import (
	"context"
	"time"
)

// DismissBoostSummaryStore is what dismissing a summary needs from storage.
type DismissBoostSummaryStore interface {
	BoostStatusStore
	DismissSummary(ctx context.Context, userID, boostID string, now time.Time) error
}

// DismissBoostSummary is DIS-105: the member has seen an ended Boost's summary; an unknown,
// foreign or already dismissed id is a no-op.
type DismissBoostSummary struct {
	store DismissBoostSummaryStore
	r     boostReader
	d     Deps
}

// NewDismissBoostSummary returns the use case.
func NewDismissBoostSummary(store DismissBoostSummaryStore, d Deps) *DismissBoostSummary {
	return &DismissBoostSummary{store: store, r: boostReader{store: store, d: d}, d: d}
}

// Run dismisses the summary and returns the status.
func (u *DismissBoostSummary) Run(ctx context.Context, userID, boostID string) (BoostStatus, error) {
	if err := u.store.DismissSummary(ctx, userID, boostID, u.d.Clock.Now()); err != nil {
		return BoostStatus{}, err
	}
	return u.r.status(ctx, userID)
}
