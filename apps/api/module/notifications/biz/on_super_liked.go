package biz

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"api/common/clock"
	"api/component/cache"
	"api/internal/enum"
	"api/module/notifications/model"
)

// OnSuperLiked is NTF-4. A super like that completed a match is covered by new_match; one push per
// sender-receiver pair for good, and at most ten per receiver per day. The pair and day counters
// are read first and counted only after the push is queued, so a retry after a failed enqueue
// still pushes; the job id keeps a retry after a queued one from pushing twice.
type OnSuperLiked struct {
	q     pushQueue
	cache cache.Cache
	clock clock.Clock
}

// NewOnSuperLiked returns the listener.
func NewOnSuperLiked(d Deps) *OnSuperLiked {
	return &OnSuperLiked{q: newPushQueue(d), cache: d.Cache, clock: d.Clock}
}

// Run queues the push.
func (u *OnSuperLiked) Run(ctx context.Context, e model.SwipeEvent) error {
	if e.MatchID != nil {
		return nil
	}
	pairKey := fmt.Sprintf("ntf:sl:pair:%s:%s", e.SwiperID, e.TargetID)
	dayKey := fmt.Sprintf("ntf:sl:day:%s:%s", e.TargetID, u.clock.Now().Format("2006-01-02"))
	// Fail open: when the cache is down the push is sent and the worker still checks the rest.
	if u.count(ctx, pairKey) >= 1 || u.count(ctx, dayKey) >= model.SuperLikePerDay {
		return nil
	}
	err := u.q.enqueue(ctx, model.PushJob{Type: enum.NotificationTypeSuperLike, RecipientID: e.TargetID, ActorID: e.SwiperID}, "super-like-"+e.SwipeID, 0)
	if err != nil {
		return err
	}
	_, _ = u.cache.Incr(ctx, pairKey, model.SuperLikePairTTL)
	_, _ = u.cache.Incr(ctx, dayKey, 24*time.Hour)
	return nil
}

// count is the value of a counter, 0 when missing or when the cache fails.
func (u *OnSuperLiked) count(ctx context.Context, key string) int64 {
	raw, ok, err := u.cache.Get(ctx, key)
	if err != nil || !ok {
		return 0
	}
	n, _ := strconv.ParseInt(string(raw), 10, 64)
	return n
}
