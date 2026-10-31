package port

import (
	"context"
	"time"

	"api/internal/enum"
)

// Liker is a member who liked or super liked the viewer and whom the viewer has not swiped
// (likes-you, MAT-25).
type Liker struct {
	SwiperID   string
	IsSuper    bool
	IsPriority bool
	LikedAt    time.Time
}

// MatchesReadStore is the swipe reads behind MatchesReads (implemented by the swipes storage).
type MatchesReadStore interface {
	// Action is the current swipe of swiperID on targetID; ok false without one.
	Action(ctx context.Context, swiperID, targetID string) (action string, ok bool, err error)
	// Likers lists the likers of viewerID outside exclude: super likes first, then priority likes
	// (SUB-39), then newest; at most limit.
	Likers(ctx context.Context, viewerID string, exclude []string, limit int) ([]Liker, error)
}

// MatchesReads answers the matches module's swipe reads: the reverse like of a mutual like
// (MAT-1) and the likers of likes-you (MAT-25). They join the transaction ctx carries (ENG-489).
type MatchesReads struct{ store MatchesReadStore }

// NewMatchesReads wraps the store.
func NewMatchesReads(s MatchesReadStore) *MatchesReads { return &MatchesReads{store: s} }

// Liked reports a like or super like of swiperID on targetID, and whether it was a super like.
func (r *MatchesReads) Liked(ctx context.Context, swiperID, targetID string) (found, isSuper bool, err error) {
	action, ok, err := r.store.Action(ctx, swiperID, targetID)
	if err != nil || !ok {
		return false, false, err
	}
	switch enum.SwipeAction(action) {
	case enum.SwipeActionLike:
		return true, false, nil
	case enum.SwipeActionSuperLike:
		return true, true, nil
	default:
		return false, false, nil
	}
}

// Likers lists the likers of viewerID outside exclude (the members the viewer matched), ranked
// for likes-you; at most limit.
func (r *MatchesReads) Likers(ctx context.Context, viewerID string, exclude []string, limit int) ([]Liker, error) {
	return r.store.Likers(ctx, viewerID, exclude, limit)
}
