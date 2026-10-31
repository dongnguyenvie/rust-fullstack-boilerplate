package biz

import (
	"context"

	"api/module/safety/model"
)

// NightlyLikeRatio checks everyone who swiped in the last 24 h (SAF-26, SAF-38).
type NightlyLikeRatio struct {
	check *CheckLikeRatio
	d     Deps
}

// NewNightlyLikeRatio returns the job.
func NewNightlyLikeRatio(check *CheckLikeRatio, d Deps) *NightlyLikeRatio {
	return &NightlyLikeRatio{check: check, d: d}
}

// Run checks each swiper; one member's failure is logged and the rest go on.
func (u *NightlyLikeRatio) Run(ctx context.Context) error {
	users, err := u.d.Swipes.SwipersSince(ctx, u.d.Clock.Now().Add(-model.Day))
	if err != nil {
		return err
	}
	flagged := 0
	for _, id := range users {
		if ok, err := u.check.Run(ctx, id); err != nil {
			u.d.Log.WarnContext(ctx, "safety: like-ratio check failed", "userId", id, "err", err)
		} else if ok {
			flagged++
		}
	}
	if flagged > 0 {
		u.d.Log.InfoContext(ctx, "safety: members flagged for liking everyone", "count", flagged)
	}
	return nil
}
