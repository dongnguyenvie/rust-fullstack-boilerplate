package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/component/queue"
	"api/module/matches/model"
)

// scheduleExpiry enqueues the delayed matches.expire (MAT-62); on failure the hourly sweep ends
// the match instead, so the caller does not fail.
func scheduleExpiry(ctx context.Context, d Deps, matchID string, expiresAt time.Time) {
	payload, err := json.Marshal(model.ExpireJob{MatchID: matchID, ExpiresAt: expiresAt.UnixMilli()})
	if err == nil {
		id := fmt.Sprintf("%s:%s:%d", model.JobExpire, matchID, expiresAt.UnixMilli())
		_, err = d.Jobs.EnqueueIn(ctx, max(0, expiresAt.Sub(d.Clock.Now())), model.JobExpire, payload, queue.WithID(id))
	}
	if err != nil {
		d.Log.ErrorContext(ctx, "scheduling the match expiry failed", "match", matchID, "err", err)
	}
}
