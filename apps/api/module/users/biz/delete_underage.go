package biz

import (
	"context"
	"time"

	authport "api/module/auth/port"
	"api/module/users/model"
)

// DeleteUnderageStore is what the underage deletion needs from storage.
type DeleteUnderageStore interface {
	UnderageStore
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// MarkDeletedUnderage blocks the identity hashes until blockUntil and deletes the account
	// with an immediate purge, in one transaction.
	MarkDeletedUnderage(ctx context.Context, userID string, hashes []string, blockUntil, now time.Time) error
}

// DeleteUnderage is P1.2: deleted at once, purged now, identities blocked for 365 days. The
// birthday confirmation shares it.
type DeleteUnderage struct {
	store DeleteUnderageStore
	d     Deps
	under underage
	sched purgeScheduler
}

// NewDeleteUnderage returns the use case.
func NewDeleteUnderage(store DeleteUnderageStore, d Deps) *DeleteUnderage {
	return &DeleteUnderage{store: store, d: d, under: underage{store, d}, sched: purgeScheduler{d}}
}

// Run deletes the member and blocks the identities.
func (u *DeleteUnderage) Run(ctx context.Context, userID string, identities []authport.UserIdentity) error {
	hashes, err := u.under.hashes(identities)
	if err != nil {
		return err
	}
	now := u.d.Clock.Now()
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.MarkDeletedUnderage(ctx, userID, hashes, now.Add(model.UnderageBlockDays*24*time.Hour), now); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicDeleted, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return err
	}
	if err := u.d.Accounts.RevokeAllSessions(ctx, userID); err != nil {
		return err
	}
	u.sched.afterDeletion(ctx, userID, now)
	u.d.Log.InfoContext(ctx, "account_deleted_underage", "userId", userID)
	return nil
}
