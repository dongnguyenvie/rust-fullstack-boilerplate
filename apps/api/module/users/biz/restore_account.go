package biz

import (
	"context"

	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// RestoreAccountStore is what restoring the account needs from storage.
type RestoreAccountStore interface {
	MyAccountStore
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// Restore sets status back on a deleted, not purged account; false when it is not.
	Restore(ctx context.Context, userID, status string) (bool, error)
}

// RestoreAccount is ACC-62: redeems the token of the ACCOUNT_PENDING_DELETION sign-in error, sets
// the status back (ACTIVE, or ONBOARDING if it never finished; a suspension or ban comes back)
// and opens a session. Conversations closed by the deletion stay closed.
type RestoreAccount struct {
	store RestoreAccountStore
	d     Deps
}

// NewRestoreAccount returns the use case.
func NewRestoreAccount(store RestoreAccountStore, d Deps) *RestoreAccount {
	return &RestoreAccount{store: store, d: d}
}

// Run restores the account and opens a session.
func (u *RestoreAccount) Run(ctx context.Context, token string, device authport.DeviceInput, meta authport.ClientMeta) (authport.AuthPayload, error) {
	userID, ok, err := u.d.Accounts.RedeemRestoreToken(ctx, token)
	if err != nil {
		return authport.AuthPayload{}, err
	}
	if !ok {
		return authport.AuthPayload{}, model.ErrRestoreUnavailable
	}
	now := u.d.Clock.Now()
	m, err := u.store.FindUser(ctx, userID)
	if err != nil {
		return authport.AuthPayload{}, err
	}
	if m == nil || m.Status != string(enum.MemberStatusDeleted) || m.PurgedAt != nil || m.PurgeAfter == nil || !m.PurgeAfter.After(now) {
		return authport.AuthPayload{}, model.ErrRestoreUnavailable
	}
	status := string(enum.MemberStatusOnboarding)
	if m.OnboardingCompletedAt != nil {
		status = string(enum.MemberStatusActive)
	}
	if prev := m.StatusBeforeDeletion; prev != nil && (*prev == string(enum.MemberStatusSuspended) || *prev == string(enum.MemberStatusBanned)) {
		status = *prev
	}
	if status == string(enum.MemberStatusBanned) {
		return authport.AuthPayload{}, model.ErrAccountBanned
	}
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		restored, err := u.store.Restore(ctx, userID, status)
		if err != nil {
			return err
		}
		if !restored {
			return model.ErrRestoreUnavailable
		}
		return u.d.Events.Publish(ctx, model.TopicRestored, model.LifecycleEvent{UserID: userID})
	})
	if err != nil {
		return authport.AuthPayload{}, err
	}
	if err := u.d.Jobs.Cancel(ctx, purgeJobID(userID, *m.PurgeAfter)); err != nil {
		u.d.Log.WarnContext(ctx, "purge job cancel failed", "userId", userID, "err", err)
	}
	u.d.Log.InfoContext(ctx, "account_restored", "userId", userID)
	if status == string(enum.MemberStatusSuspended) && (m.SuspendedUntil == nil || m.SuspendedUntil.After(now)) {
		var until any
		if m.SuspendedUntil != nil {
			until = m.SuspendedUntil.UTC()
		}
		return authport.AuthPayload{}, model.ErrAccountSuspended.WithExtra("until", until)
	}
	return u.d.Accounts.StartSession(ctx, userID, device, meta)
}
