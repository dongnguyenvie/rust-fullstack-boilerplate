// Package port is what the dating modules share through discovery: the deck exclusions other
// modules provide (DIS-3, DIS-10, DIS-42). A cross-module call joins the transaction ctx
// carries through common/dbtx (ENG-489).
package port

import "context"

// MinApprovedPhotos is DIS-2 (ticket NOL-32): approved photos a member needs to be a candidate;
// swipes applies the same rule to a target (DIS-26).
const MinApprovedPhotos = 2

// ExclusionProvider names members a viewer must never see again in the deck (DIS-3): swiped,
// matched (ever), blocked in either direction. Swipes and matches each provide one. It answers
// for one bounded page of candidates, never for the viewer's whole history (ENG-567).
type ExclusionProvider interface {
	// ExcludedAmong is the members among candidateIDs the viewer must not see.
	ExcludedAmong(ctx context.Context, viewerID string, candidateIDs []string) (map[string]bool, error)
}

// LikerProvider feeds the deck boosts (only swipes implements it): members who liked or super
// liked the viewer and are still unswiped (DIS-10), and the super likers alone, newest first
// (DIS-42).
type LikerProvider interface {
	LikedViewerIDs(ctx context.Context, viewerID string) ([]string, error)
	SuperLikedViewerIDs(ctx context.Context, viewerID string) ([]string, error)
}
