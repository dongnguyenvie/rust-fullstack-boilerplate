package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/swipes/model"
)

// SwipeLimits is DIS-32, DIS-41, DIS-51: what the member has left.
type SwipeLimits struct {
	LikesRemaining      *int       `json:"likesRemaining" doc:"0-50 on the free plan; null = unlimited"`
	LikesResetAt        *time.Time `json:"likesResetAt" doc:"When the oldest like in the 12 h window frees up; null when none is used or unlimited"`
	SuperLikesRemaining *int       `json:"superLikesRemaining" doc:"Left for the member's local day; null = unlimited"`
	SuperLikesResetAt   time.Time  `json:"superLikesResetAt" doc:"Next local midnight in the member's time zone"`
	SuperLikesBalance   int        `json:"superLikesBalance" doc:"SUB-44: purchased Super Likes left; spent after the daily allowance"`
	CanRewind           bool       `json:"canRewind" doc:"Holds REWIND and the last swipe can be undone (DIS-50..53)"`
}

// Limits are who may swipe (DIS-1, DIS-24), the limits every response carries (DIS-36) and the
// rewind rule (DIS-50..53). Allowances are counted from the stored swipes: a rewound swipe is
// deleted, so its allowance comes back (DIS-35, DIS-54); a lapsed plan falls back to the free
// window with the last 12 h already counted.
type Limits struct {
	store Store
	d     Deps
}

// NewLimits returns the limits reader.
func NewLimits(store Store, d Deps) *Limits { return &Limits{store: store, d: d} }

// Swiper is DIS-1, DIS-24: only an active member with a stored location swipes.
func (l *Limits) Swiper(ctx context.Context, userID string) (Swiper, error) {
	m, err := l.store.Member(ctx, userID)
	if err != nil {
		return Swiper{}, err
	}
	switch {
	case m == nil || m.Status == enum.MemberStatusDeleted:
		return Swiper{}, model.ErrNotFound
	case m.Status == enum.MemberStatusOnboarding:
		return Swiper{}, model.ErrOnboardingRequired
	case m.Status == enum.MemberStatusPaused:
		return Swiper{}, model.ErrProfilePaused
	case m.Status != enum.MemberStatusActive:
		return Swiper{}, model.ErrNotFound
	case !m.HasLocation:
		return Swiper{}, model.ErrLocationRequired
	}
	return Swiper{ID: userID, TimeZone: m.TimeZone}, nil
}

// Get is swipeLimits.
func (l *Limits) Get(ctx context.Context, userID string) (SwipeLimits, error) {
	s, err := l.Swiper(ctx, userID)
	if err != nil {
		return SwipeLimits{}, err
	}
	return l.For(ctx, s)
}

// For is DIS-36 for a swiper.
func (l *Limits) For(ctx context.Context, s Swiper) (SwipeLimits, error) {
	now := l.d.Clock.Now()
	likeLimit, err := l.d.Entitlements.Quota(ctx, s.ID, enum.QuotaKindLikes)
	if err != nil {
		return SwipeLimits{}, err
	}
	superLimit, err := l.d.Entitlements.Quota(ctx, s.ID, enum.QuotaKindSuperLikes)
	if err != nil {
		return SwipeLimits{}, err
	}
	rewindPlan, err := l.d.Entitlements.Has(ctx, s.ID, enum.PaidFeatureRewind)
	if err != nil {
		return SwipeLimits{}, err
	}
	out := SwipeLimits{SuperLikesResetAt: nextLocalMidnight(now, s.TimeZone)}
	if likeLimit != nil {
		w, err := l.store.Sent(ctx, s.ID, []string{string(enum.SwipeActionLike)}, now.Add(-model.LikeWindow))
		if err != nil {
			return SwipeLimits{}, err
		}
		left := max(0, *likeLimit-w.Used)
		out.LikesRemaining = &left
		if left != *likeLimit && w.Oldest != nil {
			at := w.Oldest.Add(model.LikeWindow)
			out.LikesResetAt = &at
		}
	}
	if superLimit != nil {
		used, err := l.store.PlanSuperLikes(ctx, s.ID, localMidnight(now, s.TimeZone))
		if err != nil {
			return SwipeLimits{}, err
		}
		left := max(0, *superLimit-used)
		out.SuperLikesRemaining = &left
	}
	if out.SuperLikesBalance, err = l.d.Balances.Balance(ctx, s.ID, enum.ConsumableKindSuperLikes); err != nil {
		return SwipeLimits{}, err
	}
	if rewindPlan {
		last, err := l.Rewindable(ctx, s.ID)
		if err != nil {
			return SwipeLimits{}, err
		}
		out.CanRewind = last != nil
	}
	return out, nil
}

// Rewindable is DIS-50..53: the most recent swipe, if it was made after the last rewind (one
// level only) and the pair has no match.
func (l *Limits) Rewindable(ctx context.Context, userID string) (*model.Swipe, error) {
	last, err := l.store.LastSwipe(ctx, userID)
	if err != nil || last == nil {
		return nil, err
	}
	fence, err := l.store.LastRewindAt(ctx, userID)
	if err != nil {
		return nil, err
	}
	if fence != nil && !last.CreatedAt.After(*fence) {
		return nil, nil
	}
	m, err := l.d.Matcher.MatchBetween(ctx, userID, last.TargetID)
	if err != nil || m != nil {
		return nil, err
	}
	return last, nil
}

// localMidnight is 00:00 today in the member's zone (DIS-40), in UTC.
func localMidnight(now time.Time, zone string) time.Time {
	local := now.In(location(zone))
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, local.Location()).UTC()
}

// nextLocalMidnight is DIS-41: the next 00:00 in the member's zone.
func nextLocalMidnight(now time.Time, zone string) time.Time {
	local := now.In(location(zone))
	return time.Date(local.Year(), local.Month(), local.Day()+1, 0, 0, 0, 0, local.Location()).UTC()
}

func location(name string) *time.Location {
	if name == "" {
		return time.UTC
	}
	loc, err := time.LoadLocation(name)
	if err != nil {
		return time.UTC
	}
	return loc
}
