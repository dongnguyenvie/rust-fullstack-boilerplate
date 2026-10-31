package biz

import "context"

// ApprovedPhotos is what discovery reads of a member's photos: how many are approved and live
// (DIS-2, DIS-122) and the id of the main one (PRO-131 verified badge).
type ApprovedPhotos struct {
	Count  int
	MainID string
}

// DiscoveryReadStore is what the discovery reads need from storage.
type DiscoveryReadStore interface {
	// ApprovedPhotoCounts are the approved live photos per member among userIDs: the count and the
	// first by position (one query); members without one are absent.
	ApprovedPhotoCounts(ctx context.Context, userIDs []string) (map[string]ApprovedPhotos, error)
}

// DiscoveryReads answer the discovery module's photo reads for a whole candidate set (ENG-567).
type DiscoveryReads struct{ store DiscoveryReadStore }

// NewDiscoveryReads returns the reads.
func NewDiscoveryReads(store DiscoveryReadStore) *DiscoveryReads {
	return &DiscoveryReads{store: store}
}

// ApprovedPhotos are the approved live photos of userIDs; members without one are absent.
func (r *DiscoveryReads) ApprovedPhotos(ctx context.Context, userIDs []string) (map[string]ApprovedPhotos, error) {
	if len(userIDs) == 0 {
		return map[string]ApprovedPhotos{}, nil
	}
	return r.store.ApprovedPhotoCounts(ctx, userIDs)
}
