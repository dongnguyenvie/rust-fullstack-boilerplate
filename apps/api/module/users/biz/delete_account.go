package biz

import (
	"context"
	"strings"
	"time"

	"api/module/users/model"
)

// DeleteAccountStore is what deleting the account needs from storage.
type DeleteAccountStore interface {
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// MarkDeleted sets DELETED, keeping the previous status so a suspension or ban survives a
	// restore; false when the member is missing or already deleted.
	MarkDeleted(ctx context.Context, userID string, now, purgeAfter time.Time, reason *string) (bool, error)
}

// AccountDeletion is when the account was deleted and when the purge removes it (ACC-61).
type AccountDeletion struct {
	DeletedAt time.Time
	PurgeAt   time.Time
}

// DeleteAccount is ACC-60: no OTP or password; allowed for suspended and banned accounts (ACC-64).
// The data stays 30 days for a restore, then the delayed purge removes it.
type DeleteAccount struct {
	store DeleteAccountStore
	d     Deps
	sched purgeScheduler
}

// NewDeleteAccount returns the use case.
func NewDeleteAccount(store DeleteAccountStore, d Deps) *DeleteAccount {
	return &DeleteAccount{store: store, d: d, sched: purgeScheduler{d}}
}

// Run deletes the member's account.
func (u *DeleteAccount) Run(ctx context.Context, userID string, reason *string) (AccountDeletion, error) {
	now := u.d.Clock.Now()
	purgeAfter := now.Add(model.DeletionGraceDays * 24 * time.Hour)
	var why *string
	if reason != nil && strings.TrimSpace(*reason) != "" {
		r := strings.TrimSpace(*reason)
		why = &r
	}
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		ok, err := u.store.MarkDeleted(ctx, userID, now, purgeAfter, why)
		if err != nil {
			return err
		}
		if !ok {
			return model.ErrNotFound
		}
		return u.d.Events.Publish(ctx, model.TopicDeleted, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return AccountDeletion{}, err
	}
	// ACC-39: the validator refuses a deleted member at once; the sessions end here.
	if err := u.d.Accounts.RevokeAllSessions(ctx, userID); err != nil {
		return AccountDeletion{}, err
	}
	u.sched.afterDeletion(ctx, userID, purgeAfter)
	u.d.Analytics.Capture(userID, "account_deleted", map[string]any{})
	u.d.Log.InfoContext(ctx, "account_deleted", "userId", userID)
	return AccountDeletion{DeletedAt: now, PurgeAt: purgeAfter}, nil
}
