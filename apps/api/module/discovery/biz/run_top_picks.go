package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/module/discovery/model"
)

// RunTopPicksStore is what the daily Top Picks job needs from storage.
type RunTopPicksStore interface {
	TopPicksMakerStore
	DeleteExpiredTopPicks(ctx context.Context, now time.Time) error
}

// RunTopPicks is DIS-120: the daily fan-out into one batch job per TopPicksBatchSize recently
// active members, and each batch.
type RunTopPicks struct {
	store RunTopPicksStore
	d     Deps
	maker topPicksMaker
}

// NewRunTopPicks returns the use case.
func NewRunTopPicks(store RunTopPicksStore, d Deps) *RunTopPicks {
	return &RunTopPicks{store: store, d: d, maker: newTopPicksMaker(store, d)}
}

// Run enqueues the batches; it returns how many viewers they cover.
func (u *RunTopPicks) Run(ctx context.Context) (int, error) {
	now := u.d.Clock.Now()
	since := now.AddDate(0, 0, -model.TopPicksActiveDays)
	after, total := "", 0
	for {
		ids, err := u.d.Members.RecentlyActive(ctx, since, after, model.TopPicksBatchSize)
		if err != nil {
			return total, err
		}
		if len(ids) == 0 {
			break
		}
		payload, err := json.Marshal(model.TopPicksBatchJob{ViewerIDs: ids})
		if err != nil {
			return total, err
		}
		if _, err := u.d.Jobs.Enqueue(ctx, model.JobTopPicksBatch, payload); err != nil {
			return total, err
		}
		total += len(ids)
		after = ids[len(ids)-1]
		if len(ids) < model.TopPicksBatchSize {
			break
		}
	}
	// Sets nobody will read again; live sets are replaced per viewer.
	return total, u.store.DeleteExpiredTopPicks(ctx, now)
}

// Batch computes the set of each viewer; one failure does not fail the batch. It returns how many
// viewers got a non-empty set.
func (u *RunTopPicks) Batch(ctx context.Context, j model.TopPicksBatchJob) int {
	made := 0
	for _, id := range j.ViewerIDs {
		n, err := u.maker.compute(ctx, id)
		if err != nil {
			u.d.Log.WarnContext(ctx, "top picks skipped", "viewer", id, "err", err)
			continue
		}
		if n > 0 {
			made++
		}
	}
	return made
}
