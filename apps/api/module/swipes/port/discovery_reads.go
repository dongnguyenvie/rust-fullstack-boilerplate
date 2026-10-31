package port

import (
	"context"
	"time"
)

// DiscoveryReadStore is the swipe reads behind DiscoveryReads (implemented by the swipes storage).
type DiscoveryReadStore interface {
	// LikesReceived counts the likes and super likes targetID received in [from, to).
	LikesReceived(ctx context.Context, targetID string, from, to time.Time) (int, error)
}

// DiscoveryReads answers the discovery module's swipe reads: the likes a Boost brought (DIS-104).
type DiscoveryReads struct{ store DiscoveryReadStore }

// NewDiscoveryReads wraps the store.
func NewDiscoveryReads(s DiscoveryReadStore) *DiscoveryReads { return &DiscoveryReads{store: s} }

// LikesReceived counts the likes and super likes targetID received in [from, to) (still stored).
func (r *DiscoveryReads) LikesReceived(ctx context.Context, targetID string, from, to time.Time) (int, error) {
	return r.store.LikesReceived(ctx, targetID, from, to)
}
