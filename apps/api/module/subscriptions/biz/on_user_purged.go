package biz

import (
	"context"

	"api/module/subscriptions/model"
)

// PurgeStore is what the purge needs from storage.
type PurgeStore interface {
	// Purge removes the member's subscription data (ACC-61).
	Purge(ctx context.Context, userID string) error
}

// OnUserPurged is ACC-61: the purge removes the member's entitlements, store links, ledger, invite
// code, referrals and promo redemptions.
type OnUserPurged struct {
	store PurgeStore
	ent   *Entitlements
}

// NewOnUserPurged returns the use case.
func NewOnUserPurged(store PurgeStore, ent *Entitlements) *OnUserPurged {
	return &OnUserPurged{store: store, ent: ent}
}

// Run purges the member of the event; it is idempotent.
func (u *OnUserPurged) Run(ctx context.Context, e model.UserPurgedEvent) error {
	if e.UserID == "" {
		return nil
	}
	if err := u.store.Purge(ctx, e.UserID); err != nil {
		return err
	}
	u.ent.Invalidate(ctx, e.UserID)
	return nil
}
