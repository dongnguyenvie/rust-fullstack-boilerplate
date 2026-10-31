package biz

import (
	"context"

	"api/module/moderation/model"
)

// OnPurgedStore is what the purge of a member needs from storage.
type OnPurgedStore interface {
	SelfieStore
	VerificationsOf(ctx context.Context, userID string) ([]model.Verification, error)
	DeleteVerificationsOf(ctx context.Context, userID string) error
}

// OnPurged deletes a purged member's selfies and verification rows (MOD-67).
type OnPurged struct {
	store OnPurgedStore
	d     Deps
}

// NewOnPurged returns the listener.
func NewOnPurged(store OnPurgedStore, d Deps) *OnPurged { return &OnPurged{store: store, d: d} }

// Run handles users.purged.
func (u *OnPurged) Run(ctx context.Context, e model.UserEvent) error {
	rows, err := u.store.VerificationsOf(ctx, e.UserID)
	if err != nil {
		return err
	}
	for i := range rows {
		deleteSelfie(ctx, u.store, u.d, &rows[i])
	}
	return u.store.DeleteVerificationsOf(ctx, e.UserID)
}
