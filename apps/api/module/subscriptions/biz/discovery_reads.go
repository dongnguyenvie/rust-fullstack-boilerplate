package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/subscriptions/model"
)

// DiscoveryReadStore is what the discovery reads need from storage.
type DiscoveryReadStore interface {
	// CurrentPlansAmong are the plans of the ACTIVE / GRACE rows that have not ended, per member
	// among userIDs (one query).
	CurrentPlansAmong(ctx context.Context, userIDs []string, now time.Time) (map[string][]enum.SubscriptionTier, error)
}

// DiscoveryReads answer the discovery module's plan reads for a whole candidate set at once
// (DIS-91 incognito, DIS-114 passport), one query per call (ENG-567).
type DiscoveryReads struct {
	store DiscoveryReadStore
	d     Deps
}

// NewDiscoveryReads returns the reads.
func NewDiscoveryReads(store DiscoveryReadStore, d Deps) *DiscoveryReads {
	return &DiscoveryReads{store: store, d: d}
}

// HoldersOf is the set of userIDs whose plan grants f (the same rule as Entitlements.Has, read
// from the database for the whole set).
func (r *DiscoveryReads) HoldersOf(ctx context.Context, userIDs []string, f enum.PaidFeature) (map[string]bool, error) {
	out := map[string]bool{}
	if len(userIDs) == 0 {
		return out, nil
	}
	plans, err := r.store.CurrentPlansAmong(ctx, userIDs, r.d.Clock.Now())
	if err != nil {
		return nil, err
	}
	for id, tiers := range plans {
		for _, t := range tiers {
			if model.HasFeature(t, f) {
				out[id] = true
				break
			}
		}
	}
	return out, nil
}
