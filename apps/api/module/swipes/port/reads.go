package port

import (
	"context"
	"time"
)

// ReadStore is the swipe reads behind Reads (implemented by the swipes storage).
type ReadStore interface {
	// LikeStats counts the member's most recent window swipes and the likes + super likes in them.
	LikeStats(ctx context.Context, userID string, window int) (total, likes int, err error)
	// SwipersSince lists members who swiped after since.
	SwipersSince(ctx context.Context, since time.Time) ([]string, error)
	// Action is the current swipe of swiperID on targetID; ok false without one.
	Action(ctx context.Context, swiperID, targetID string) (action string, ok bool, err error)
}

// Reads answers other modules' swipe reads: safety's like-ratio and bot checks (SAF-26) and the
// notifications push gate (a rewound super like is not pushed, DIS-50).
type Reads struct{ store ReadStore }

// NewReads wraps the store.
func NewReads(s ReadStore) *Reads { return &Reads{store: s} }

// LikeStats counts the member's most recent window swipes and the likes + super likes in them.
func (r *Reads) LikeStats(ctx context.Context, userID string, window int) (total, likes int, err error) {
	return r.store.LikeStats(ctx, userID, window)
}

// SwipersSince lists members who swiped after since.
func (r *Reads) SwipersSince(ctx context.Context, since time.Time) ([]string, error) {
	return r.store.SwipersSince(ctx, since)
}

// Action is the current swipe of swiperID on targetID (an enum.SwipeAction value); ok false
// without one (never swiped, or rewound).
func (r *Reads) Action(ctx context.Context, swiperID, targetID string) (string, bool, error) {
	return r.store.Action(ctx, swiperID, targetID)
}
