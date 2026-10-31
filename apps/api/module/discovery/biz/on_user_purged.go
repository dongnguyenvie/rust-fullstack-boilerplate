package biz

import (
	"context"
	"errors"

	"api/module/discovery/model"
)

// OnUserPurgedStore is what the purge listener needs from storage.
type OnUserPurgedStore interface {
	PurgeBoosts(ctx context.Context, userID string) error
	// PurgeTopPicks removes the member's picks and every pick of them.
	PurgeTopPicks(ctx context.Context, userID string) error
}

// OnUserPurged is ACC-61: a purged member's Boosts and Top Picks go; a failure retries both,
// which are idempotent deletes.
type OnUserPurged struct{ store OnUserPurgedStore }

// NewOnUserPurged returns the listener.
func NewOnUserPurged(store OnUserPurgedStore) *OnUserPurged { return &OnUserPurged{store: store} }

// Run handles one users.purged event.
func (u *OnUserPurged) Run(ctx context.Context, e model.UserPurgedEvent) error {
	if e.UserID == "" {
		return nil
	}
	return errors.Join(u.store.PurgeBoosts(ctx, e.UserID), u.store.PurgeTopPicks(ctx, e.UserID))
}
