package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/component/queue"
	"api/module/admin/model"
)

// InitialBackfillStore is what the start-up check needs from storage.
type InitialBackfillStore interface {
	// MetricsEmpty reports that daily_metrics has no row at all.
	MetricsEmpty(ctx context.Context) (bool, error)
}

// InitialBackfill is ADM-42: an empty daily_metrics at start-up queues one backfill.
type InitialBackfill struct {
	store InitialBackfillStore
	d     Deps
}

// NewInitialBackfill returns the use case.
func NewInitialBackfill(store InitialBackfillStore, d Deps) *InitialBackfill {
	return &InitialBackfill{store: store, d: d}
}

// Run queues the 90-day backfill once when no daily_metrics row exists; the job id dedupes
// concurrent start-ups while the job waits. A failure is logged, never fatal.
func (u *InitialBackfill) Run(q queue.Enqueuer) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	empty, err := u.store.MetricsEmpty(ctx)
	if err != nil {
		u.d.Log.Warn("admin: metrics backfill check failed", "err", err)
		return
	}
	if !empty {
		return
	}
	payload, _ := json.Marshal(model.BackfillJob{Days: model.MetricsBackfillDays})
	if _, err := q.Enqueue(ctx, model.JobMetricsBackfill, payload, queue.WithID(model.InitialBackfillID)); err != nil {
		u.d.Log.Warn("admin: metrics backfill enqueue failed", "err", err)
	}
}
