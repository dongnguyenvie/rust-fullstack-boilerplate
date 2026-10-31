package port

import (
	"context"

	"api/module/profiles/biz"
)

// DiscoveryViewer is the profiles side of a deck viewer.
type DiscoveryViewer = biz.DiscoveryViewer

// DiscoveryCandidate is the profiles side of a deck candidate.
type DiscoveryCandidate = biz.DiscoveryCandidate

// DiscoveryProfile is the profile part of a deck candidate.
type DiscoveryProfile = biz.DiscoveryProfile

// DiscoveryReads answer the discovery module's profile reads (DIS-4, DIS-91, DIS-122, DIS-131).
type DiscoveryReads struct{ r *biz.DiscoveryReads }

// NewDiscoveryReads wraps the reads.
func NewDiscoveryReads(r *biz.DiscoveryReads) *DiscoveryReads { return &DiscoveryReads{r: r} }

// DiscoveryViewer is the viewer's settings and profile.
func (a *DiscoveryReads) DiscoveryViewer(ctx context.Context, userID string) (DiscoveryViewer, error) {
	return a.r.DiscoveryViewer(ctx, userID)
}

// DiscoveryCandidates are the members among userIDs with discovery settings, with their profile.
func (a *DiscoveryReads) DiscoveryCandidates(ctx context.Context, userIDs []string) (map[string]DiscoveryCandidate, error) {
	return a.r.DiscoveryCandidates(ctx, userIDs)
}
