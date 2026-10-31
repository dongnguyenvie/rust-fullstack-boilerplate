// Package port is what the dating modules share through discovery: the deck exclusions other
// modules provide (DIS-3, DIS-10, DIS-42), the public profile cards are made of, and the database
// transaction a cross-module call joins.
package port

import (
	"context"
	"encoding/json"

	"gorm.io/gorm"
)

// MinApprovedPhotos is DIS-2 (ticket NOL-32): approved photos a member needs to be a candidate;
// swipes applies the same rule to a target (DIS-26).
const MinApprovedPhotos = 2

// ExclusionProvider names members a viewer must never see again in the deck (DIS-3): swiped,
// matched (ever), blocked in either direction. Swipes, matches and safety each provide one.
type ExclusionProvider interface {
	ExcludedUserIDs(ctx context.Context, viewerID string) ([]string, error)
}

// LikerProvider feeds the deck boosts (only swipes implements it): members who liked or super
// liked the viewer and are still unswiped (DIS-10), and the super likers alone, newest first
// (DIS-42).
type LikerProvider interface {
	LikedViewerIDs(ctx context.Context, viewerID string) ([]string, error)
	SuperLikedViewerIDs(ctx context.Context, viewerID string) ([]string, error)
}

// PublicProfile is another member's public card as the profiles module renders it (P3, PRO-11).
// The dating modules read UserID and DistanceKm; Card is the whole card, sent to clients as is.
type PublicProfile struct {
	UserID string
	// DistanceKm is the card's distance, nil when hidden (DIS-86) or passporting (DIS-114).
	DistanceKm *int
	// Card is the profiles module's PublicProfile, encoded.
	Card json.RawMessage
}

// WithDistance returns the card with distanceKm replaced (PRO-40 preview).
func (p PublicProfile) WithDistance(km int) PublicProfile {
	var fields map[string]any
	if json.Unmarshal(p.Card, &fields) != nil || fields == nil {
		return p
	}
	fields["distanceKm"] = km
	raw, err := json.Marshal(fields)
	if err != nil {
		return p
	}
	p.Card, p.DistanceKm = raw, &km
	return p
}

type txKey struct{}

// WithTx returns ctx carrying the open transaction tx, so a provider called inside it (the
// matcher in the swipe insert, a balance spend in a Boost activation) joins it.
func WithTx(ctx context.Context, tx *gorm.DB) context.Context {
	return context.WithValue(ctx, txKey{}, tx)
}

// TxFrom is the transaction ctx carries, if any.
func TxFrom(ctx context.Context) (*gorm.DB, bool) {
	tx, ok := ctx.Value(txKey{}).(*gorm.DB)
	return tx, ok
}
