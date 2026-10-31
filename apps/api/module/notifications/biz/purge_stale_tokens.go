package biz

import (
	"context"
	"time"

	"api/component/queue"
	"api/module/notifications/model"
)

// PurgeStaleTokensStore is what the purge needs from storage.
type PurgeStaleTokensStore interface {
	DeleteStaleTokens(ctx context.Context, cutoff time.Time) (int, error)
}

// PurgeStaleTokens is NTF-10: tokens not seen for 90 days go.
type PurgeStaleTokens struct {
	store PurgeStaleTokensStore
	d     Deps
}

// NewPurgeStaleTokens returns the use case.
func NewPurgeStaleTokens(store PurgeStaleTokensStore, d Deps) *PurgeStaleTokens {
	return &PurgeStaleTokens{store: store, d: d}
}

// Handle is the model.JobPurgeTokens handler.
func (u *PurgeStaleTokens) Handle(ctx context.Context, _ queue.Job) error {
	_, err := u.Run(ctx)
	return err
}

// Run deletes the stale tokens and returns how many went.
func (u *PurgeStaleTokens) Run(ctx context.Context) (int, error) {
	return u.store.DeleteStaleTokens(ctx, u.d.Clock.Now().AddDate(0, 0, -model.TokenStaleDays))
}
