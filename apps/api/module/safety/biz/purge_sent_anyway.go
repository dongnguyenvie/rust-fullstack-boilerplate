package biz

import (
	"context"
	"time"

	"api/module/safety/model"
)

// PurgeSentAnywayStore is what the retention purge needs from storage.
type PurgeSentAnywayStore interface {
	DeleteConfirmationsBefore(ctx context.Context, before time.Time) error
}

// PurgeSentAnyway deletes confirmations older than 90 days (CHA-65).
type PurgeSentAnyway struct {
	store PurgeSentAnywayStore
	d     Deps
}

// NewPurgeSentAnyway returns the job.
func NewPurgeSentAnyway(store PurgeSentAnywayStore, d Deps) *PurgeSentAnyway {
	return &PurgeSentAnyway{store: store, d: d}
}

// Run deletes them.
func (u *PurgeSentAnyway) Run(ctx context.Context) error {
	return u.store.DeleteConfirmationsBefore(ctx, u.d.Clock.Now().Add(-model.Rules.SentAnywayKeep))
}
