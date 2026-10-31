package biz

import (
	"context"
	"time"

	"api/module/users/model"
)

// PurgeSweepStore is what the sweep needs from storage.
type PurgeSweepStore interface {
	// OverduePurges are deleted accounts past purgeAfter before `before` and not purged, oldest first.
	OverduePurges(ctx context.Context, before time.Time, limit int) ([]model.User, error)
}

// PurgeSweep is the hourly users.purge-sweep schedule and ACC-108: re-enqueues purges lost by the
// queue (restart, retries used up) for accounts past purgeAfter by more than an hour. A duplicate
// is harmless.
type PurgeSweep struct {
	store PurgeSweepStore
	d     Deps
	sched purgeScheduler
}

// NewPurgeSweep returns the use case.
func NewPurgeSweep(store PurgeSweepStore, d Deps) *PurgeSweep {
	return &PurgeSweep{store: store, d: d, sched: purgeScheduler{d}}
}

// Run re-enqueues the overdue purges.
func (u *PurgeSweep) Run(ctx context.Context, _ []byte) error {
	n, err := u.requeue(ctx)
	if n > 0 {
		u.d.Log.InfoContext(ctx, "purges requeued", "count", n)
	}
	return err
}

func (u *PurgeSweep) requeue(ctx context.Context) (int, error) {
	overdue, err := u.store.OverduePurges(ctx, u.d.Clock.Now().Add(-time.Hour), 500)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, m := range overdue {
		if m.PurgeAfter == nil {
			continue
		}
		if err := u.sched.schedulePurge(ctx, m.ID, *m.PurgeAfter); err != nil {
			return n, err
		}
		n++
	}
	return n, nil
}
