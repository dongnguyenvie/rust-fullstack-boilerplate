package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/swipes/model"
)

// Entitlements are the plan values of a member (subscriptions). Quota nil = unlimited.
type Entitlements interface {
	Has(ctx context.Context, userID string, feature enum.PaidFeature) (bool, error)
	Quota(ctx context.Context, userID string, kind enum.QuotaKind) (*int, error)
}

// Balances are the purchased consumables (SUB-43..45, subscriptions). Spend and Restore join the
// transaction ctx carries (common/dbtx); ref is the target member.
type Balances interface {
	Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error)
	Spend(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) (bool, error)
	Restore(ctx context.Context, userID string, kind enum.ConsumableKind, ref string) error
}

// Window is a rolling allowance read: how many were used and the oldest one inside the window.
type Window struct {
	Used   int
	Oldest *time.Time
}

// LimiterStore is what the limits need from storage.
type LimiterStore interface {
	// Sent counts the swiper's swipes of actions since `since` (and the oldest one).
	Sent(ctx context.Context, swiperID string, actions []string, since time.Time) (Window, error)
	// PlanSuperLikes counts super likes from the plan allowance since `since`.
	PlanSuperLikes(ctx context.Context, swiperID string, since time.Time) (int, error)
	LastSwipe(ctx context.Context, swiperID string) (*model.Swipe, error)
	LastRewindAt(ctx context.Context, swiperID string) (*time.Time, error)
}

// Swiper is who swipes.
type Swiper struct {
	ID       string
	TimeZone string
}

// LimitsView is DIS-32, DIS-41, DIS-51: what the member has left.
type LimitsView struct {
	LikesRemaining      *int
	LikesResetAt        *time.Time
	SuperLikesRemaining *int
	SuperLikesResetAt   time.Time
	SuperLikesBalance   int
	CanRewind           bool
}

// limiter is who may swipe (DIS-1, DIS-24), the limits every response carries (DIS-36) and the
// rewind rule (DIS-50..53), shared by swipe, rewind and swipeLimits. Allowances are counted from
// the stored swipes: a rewound swipe is deleted, so its allowance comes back (DIS-35, DIS-54); a
// lapsed plan falls back to the free window with the last 12 h already counted.
type limiter struct {
	store LimiterStore
	d     Deps
}

func newLimiter(store LimiterStore, d Deps) limiter { return limiter{store: store, d: d} }

// swiper is DIS-1, DIS-24: only an active member with a stored location swipes.
func (l limiter) swiper(ctx context.Context, userID string) (Swiper, error) {
	m, err := l.d.Members.Member(ctx, userID)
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

// limits is DIS-36 for a swiper.
func (l limiter) limits(ctx context.Context, s Swiper) (LimitsView, error) {
	now := l.d.Clock.Now()
	likeLimit, err := l.d.Entitlements.Quota(ctx, s.ID, enum.QuotaKindLikes)
	if err != nil {
		return LimitsView{}, err
	}
	superLimit, err := l.d.Entitlements.Quota(ctx, s.ID, enum.QuotaKindSuperLikes)
	if err != nil {
		return LimitsView{}, err
	}
	rewindPlan, err := l.d.Entitlements.Has(ctx, s.ID, enum.PaidFeatureRewind)
	if err != nil {
		return LimitsView{}, err
	}
	out := LimitsView{SuperLikesResetAt: nextLocalMidnight(now, s.TimeZone)}
	if likeLimit != nil {
		w, err := l.store.Sent(ctx, s.ID, []string{string(enum.SwipeActionLike)}, now.Add(-model.LikeWindow))
		if err != nil {
			return LimitsView{}, err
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
			return LimitsView{}, err
		}
		left := max(0, *superLimit-used)
		out.SuperLikesRemaining = &left
	}
	if out.SuperLikesBalance, err = l.d.Balances.Balance(ctx, s.ID, enum.ConsumableKindSuperLikes); err != nil {
		return LimitsView{}, err
	}
	if rewindPlan {
		last, err := l.rewindable(ctx, s.ID)
		if err != nil {
			return LimitsView{}, err
		}
		out.CanRewind = last != nil
	}
	return out, nil
}

// rewindable is DIS-50..53: the most recent swipe, if it was made after the last rewind (one
// level only) and the pair has no match.
func (l limiter) rewindable(ctx context.Context, userID string) (*model.Swipe, error) {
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
