package biz

import (
	"context"

	"api/module/swipes/model"
)

// OnUserPurgedStore is what the purge listener needs from storage.
type OnUserPurgedStore interface {
	Purge(ctx context.Context, userID string) error
}

// OnUserPurged removes a purged member's swipes, sent and received (ACC-61).
type OnUserPurged struct{ store OnUserPurgedStore }

// NewOnUserPurged returns the use case.
func NewOnUserPurged(store OnUserPurgedStore, _ Deps) *OnUserPurged {
	return &OnUserPurged{store: store}
}

// Run is the users.purged listener.
func (u *OnUserPurged) Run(ctx context.Context, e model.UserPurgedEvent) error {
	if e.UserID == "" {
		return nil
	}
	return u.store.Purge(ctx, e.UserID)
}
