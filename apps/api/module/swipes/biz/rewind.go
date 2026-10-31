package biz

import (
	"context"

	"api/common/apperror"
	"api/internal/enum"
	"api/module/swipes/model"
)

// RewindResult is the body of rewind.
type RewindResult struct {
	Swipe  SwipeModel  `json:"swipe" doc:"The swipe that was undone; the client puts that card back on top (DIS-50)"`
	Limits SwipeLimits `json:"limits"`
}

// Rewinds are DIS-50..55: paid only, one level, never a swipe that made a match; the allowance the
// swipe used comes back (DIS-35, DIS-54, SUB-45).
type Rewinds struct {
	store  Store
	limits *Limits
	d      Deps
}

// NewRewinds returns the rewind use case.
func NewRewinds(store Store, limits *Limits, d Deps) *Rewinds {
	return &Rewinds{store: store, limits: limits, d: d}
}

// Rewind undoes the member's most recent swipe.
func (r *Rewinds) Rewind(ctx context.Context, userID string) (RewindResult, error) {
	swiper, err := r.limits.Swiper(ctx, userID)
	if err != nil {
		return RewindResult{}, err
	}
	ok, err := r.d.Entitlements.Has(ctx, userID, enum.PaidFeatureRewind)
	if err != nil {
		return RewindResult{}, err
	}
	if !ok {
		return RewindResult{}, entitlementRequired(enum.PaidFeatureRewind)
	}
	var undone *model.Swipe
	err = r.store.InSwiperLock(ctx, userID, func(ctx context.Context) error {
		last, err := r.limits.Rewindable(ctx, userID)
		if err != nil {
			return err
		}
		if last == nil {
			return model.ErrRewindNotAllowed
		}
		// The like and plan super-like windows count stored swipes: deleting it gives them back.
		if err := r.store.Rewind(ctx, last, r.d.Clock.Now()); err != nil {
			return err
		}
		// SUB-45: a purchased super like goes back to the balance.
		if last.SuperLikeSource != nil && *last.SuperLikeSource == string(enum.SuperLikeSourcePack) {
			if err := r.d.Balances.Restore(ctx, userID, enum.ConsumableKindSuperLikes, last.TargetID); err != nil {
				return err
			}
		}
		undone = last
		return nil
	})
	if err != nil {
		return RewindResult{}, err
	}
	if isPositive(undone.Action) {
		publish(ctx, r.d, model.TopicRewound, undone, nil)
	}
	limits, err := r.limits.For(ctx, swiper)
	if err != nil {
		return RewindResult{}, err
	}
	return RewindResult{Swipe: toModel(undone), Limits: limits}, nil
}

func entitlementRequired(f enum.PaidFeature) error {
	return model.ErrEntitlementRequired.WithDetails(apperror.FieldError{
		Message: "the plan does not include this feature", Location: "entitlement", Value: string(f),
	})
}
