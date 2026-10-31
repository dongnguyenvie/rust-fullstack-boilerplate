// Package port is what the matches module implements for swipes: match creation inside the swipe
// transaction (MAT-1..3) and the match a pair has (DIS-27, DIS-53).
package port

import (
	"context"
	"time"

	"api/internal/enum"
)

// Swipe is a stored swipe.
type Swipe struct {
	ID        string
	SwiperID  string
	TargetID  string
	Action    enum.SwipeAction
	CreatedAt time.Time
}

// MatchRef is the part of a match the swipe response and the rewind rule need, seen by one member.
type MatchRef struct {
	MatchID     string
	CreatedAt   time.Time
	IsSuperLike bool
	// OtherUserID is the member the viewer matched with.
	OtherUserID string
	// ExpiresAt is MAT-60; nil once a message was sent.
	ExpiresAt *time.Time
	// CanExtend is MAT-64.
	CanExtend bool
	// Created is set when this swipe created the match (AfterCommit announces it).
	Created bool
}

// Matcher creates matches. The matches module provides it; without it nobody matches.
type Matcher interface {
	// OnPositiveSwipe runs inside the transaction that stored a like or super like (ctx carries it,
	// discovery port.TxFrom) and returns the match when this swipe completes a pair.
	OnPositiveSwipe(ctx context.Context, s Swipe) (*MatchRef, error)
	// MatchBetween is any match of the pair, active or ended, seen by viewerID.
	MatchBetween(ctx context.Context, viewerID, otherID string) (*MatchRef, error)
	// AfterCommit is called once the swipe transaction committed, for a match the swipe created by
	// swiperID: the event and the realtime notice to the member who liked first (MAT-5).
	AfterCommit(ctx context.Context, swiperID string, ref MatchRef) error
}
