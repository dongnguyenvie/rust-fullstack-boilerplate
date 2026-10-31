package port

import (
	"context"

	"api/module/photos/biz"
)

// ApprovedPhotos is the approved photo count and main photo of a member (DIS-2, PRO-131).
type ApprovedPhotos = biz.ApprovedPhotos

// DiscoveryReads answer the discovery module's photo reads (the deck and Top Picks).
type DiscoveryReads struct{ r *biz.DiscoveryReads }

// NewDiscoveryReads wraps the reads.
func NewDiscoveryReads(r *biz.DiscoveryReads) *DiscoveryReads { return &DiscoveryReads{r: r} }

// ApprovedPhotos are the approved live photos of userIDs, one query; members without one are
// absent.
func (a *DiscoveryReads) ApprovedPhotos(ctx context.Context, userIDs []string) (map[string]ApprovedPhotos, error) {
	return a.r.ApprovedPhotos(ctx, userIDs)
}
