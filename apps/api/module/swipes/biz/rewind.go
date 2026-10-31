package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/swipes/model"
)

// RewindStore is what rewind needs from storage.
type RewindStore interface {
	LimiterStore
	// InSwiperLock runs fn in a transaction holding the member's swipe lock (DIS-52); ctx carries it.
	InSwiperLock(ctx context.Context, userID string, fn func(ctx context.Context) error) error
	Rewind(ctx context.Context, s *model.Swipe, undoneAt time.Time) error
}

// RewindResult is what rewind returns.
type RewindResult struct {
	// Swipe is the swipe that was undone; the client puts that card back on top (DIS-50).
	Swipe  SwipeView
	Limits LimitsView
}

// Rewind is DIS-50..55: paid only, one level, never a swipe that made a match; the allowance the
// swipe used comes back (DIS-35, DIS-54, SUB-45).
type Rewind struct {
	store RewindStore
	lim   limiter
	d     Deps
}

// NewRewind returns the use case.
func NewRewind(store RewindStore, d Deps) *Rewind {
	return &Rewind{store: store, lim: newLimiter(store, d), d: d}
}

// Run undoes the member's most recent swipe.
func (u *Rewind) Run(ctx context.Context, userID string) (RewindResult, error) {
	swiper, err := u.lim.swiper(ctx, userID)
	if err != nil {
		return RewindResult{}, err
	}
	ok, err := u.d.Entitlements.Has(ctx, userID, enum.PaidFeatureRewind)
	if err != nil {
		return RewindResult{}, err
	}
	if !ok {
		return RewindResult{}, entitlementRequired(enum.PaidFeatureRewind)
	}
	var undone *model.Swipe
	err = u.store.InSwiperLock(ctx, userID, func(ctx context.Context) error {
		last, err := u.lim.rewindable(ctx, userID)
		if err != nil {
			return err
		}
		if last == nil {
			return model.ErrRewindNotAllowed
		}
		// The like and plan super-like windows count stored swipes: deleting it gives them back.
		if err := u.store.Rewind(ctx, last, u.d.Clock.Now()); err != nil {
			return err
		}
		// SUB-45: a purchased super like goes back to the balance.
		if last.SuperLikeSource != nil && *last.SuperLikeSource == string(enum.SuperLikeSourcePack) {
			if err := u.d.Balances.Restore(ctx, userID, enum.ConsumableKindSuperLikes, last.TargetID); err != nil {
				return err
			}
		}
		undone = last
		if isPositive(last.Action) {
			return u.d.Events.Publish(ctx, model.TopicRewound, swipeEvent(last, nil))
		}
		return nil
	})
	if err != nil {
		return RewindResult{}, err
	}
	limits, err := u.lim.limits(ctx, swiper)
	if err != nil {
		return RewindResult{}, err
	}
	return RewindResult{Swipe: swipeViewOf(undone), Limits: limits}, nil
}

func entitlementRequired(f enum.PaidFeature) error {
	return model.ErrEntitlementRequired.WithExtra("entitlement", string(f))
}
