package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/safety/model"
)

// LikeStats are a member's recent swipes (SAF-26).
type LikeStats struct{ Total, Likes int }

// Swipes is what safety asks of the swipes module.
type Swipes interface {
	// LikeStats counts the member's most recent window swipes and the likes + super likes in them.
	LikeStats(ctx context.Context, userID string, window int) (LikeStats, error)
	// SwipersSince lists members who swiped after since.
	SwipersSince(ctx context.Context, since time.Time) ([]string, error)
}

// CheckLikeRatioStore is what the like-ratio check needs from storage.
type CheckLikeRatioStore interface {
	// RecentClearedFlag reports a LIKE_EVERYONE flag still open or CLEARed after since.
	RecentClearedFlag(ctx context.Context, userID string, typ enum.UserFlagType, since time.Time) (bool, error)
}

// CheckLikeRatio is SAF-26: over the most recent 500 swipes, at least 200 and a like ratio above
// 95 %. Skipped while a flag is open or for 30 days after a moderator's clear (SAF-28).
type CheckLikeRatio struct {
	store CheckLikeRatioStore
	raise *RaiseFlag
	d     Deps
}

// NewCheckLikeRatio returns the use case.
func NewCheckLikeRatio(store CheckLikeRatioStore, raise *RaiseFlag, d Deps) *CheckLikeRatio {
	return &CheckLikeRatio{store: store, raise: raise, d: d}
}

// Run reports true when it flagged the member.
func (u *CheckLikeRatio) Run(ctx context.Context, userID string) (bool, error) {
	st, err := u.d.Swipes.LikeStats(ctx, userID, model.Rules.LikeRatioWindowSwipes)
	if err != nil {
		return false, err
	}
	if st.Total < model.Rules.LikeRatioMinSwipes || float64(st.Likes)/float64(st.Total) <= model.Rules.LikeRatioThreshold {
		return false, nil
	}
	skip, err := u.store.RecentClearedFlag(ctx, userID, enum.UserFlagTypeLikeEveryone, u.d.Clock.Now().Add(-model.Rules.LikeRatioClearWindow))
	if err != nil || skip {
		return false, err
	}
	return u.raise.Run(ctx, userID, enum.UserFlagTypeLikeEveryone, enum.ModerationPriorityNormal,
		map[string]any{"total": st.Total, "likes": st.Likes, "ratio": float64(st.Likes) / float64(st.Total)})
}
