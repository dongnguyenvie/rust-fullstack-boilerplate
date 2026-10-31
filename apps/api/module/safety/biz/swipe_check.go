package biz

import (
	"context"
	"time"

	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/safety/model"
)

// SwipeCheckStore is what the swipe guard needs from storage.
type SwipeCheckStore interface {
	HasOpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (bool, error)
}

// SwipeCheck is SAF-24 / SAF-27 / SAF-39, run before every new swipe: fixed windows per minute and
// per day, or 20 per hour while a LIKE_EVERYONE flag is open. A tripped daily cap raises
// RATE_LIMITED (SAF-38).
type SwipeCheck struct {
	store SwipeCheckStore
	flags *RateFlags
	d     Deps
}

// NewSwipeCheck returns the use case.
func NewSwipeCheck(store SwipeCheckStore, flags *RateFlags, d Deps) *SwipeCheck {
	return &SwipeCheck{store: store, flags: flags, d: d}
}

// Run reports ok false with the reset time when a window is full.
func (u *SwipeCheck) Run(ctx context.Context, userID string) (ok bool, resetsAt time.Time, err error) {
	lim := model.RateLimits.Swipes
	throttled, err := u.store.HasOpenFlag(ctx, userID, enum.UserFlagTypeLikeEveryone)
	if err != nil {
		return false, time.Time{}, err
	}
	type window struct {
		name string
		rule ratelimit.Rule
	}
	windows := []window{{"swipes.perMinute", ratelimit.Rule{Limit: lim.PerMinute, Window: time.Minute}}, {"swipes.perDay", ratelimit.Rule{Limit: lim.PerDay, Window: model.Day}}}
	if throttled {
		windows = append(windows, window{"swipes.throttled", ratelimit.Rule{Limit: lim.ThrottledPerHour, Window: time.Hour}})
	}
	for _, w := range windows {
		res, err := u.d.Limiter.Allow(ctx, "safety:rl:"+w.name+":"+userID, w.rule)
		if err != nil {
			return false, time.Time{}, err
		}
		if !res.Allowed {
			if w.name == "swipes.perDay" {
				u.flags.CapReached(ctx, userID, w.name)
			}
			return false, u.d.Clock.Now().Add(res.RetryAfter), nil
		}
	}
	return true, time.Time{}, nil
}
