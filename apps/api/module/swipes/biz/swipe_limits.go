package biz

import "context"

// SwipeLimitsStore is what swipeLimits needs from storage.
type SwipeLimitsStore interface {
	LimiterStore
}

// SwipeLimits is DIS-32, DIS-41, DIS-51: what the member has left.
type SwipeLimits struct{ lim limiter }

// NewSwipeLimits returns the use case.
func NewSwipeLimits(store SwipeLimitsStore, d Deps) *SwipeLimits {
	return &SwipeLimits{lim: newLimiter(store, d)}
}

// Run reads the member's limits.
func (u *SwipeLimits) Run(ctx context.Context, userID string) (LimitsView, error) {
	s, err := u.lim.swiper(ctx, userID)
	if err != nil {
		return LimitsView{}, err
	}
	return u.lim.limits(ctx, s)
}
