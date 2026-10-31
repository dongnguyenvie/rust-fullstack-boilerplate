package biz

import (
	"context"

	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// UnlinkIdentityStore is what unlinking needs from storage: the users row follows the identities.
type UnlinkIdentityStore interface {
	// InTx runs fn in a transaction (a savepoint inside one).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// UpdateUser sets columns (snake_case) and updated_at.
	UpdateUser(ctx context.Context, id string, fields map[string]any) error
}

// contactEmail is ACC-23: the email identity first, then Google, Apple, Facebook.
func contactEmail(identities []authport.UserIdentity) string {
	for _, p := range []enum.AuthProvider{enum.AuthProviderEmail, enum.AuthProviderGoogle, enum.AuthProviderApple, enum.AuthProviderFacebook} {
		for _, i := range identities {
			if i.Provider == string(p) && i.Email != nil && *i.Email != "" {
				return *i.Email
			}
		}
	}
	return ""
}

// UnlinkIdentity removes a sign-in method (ACC-22), keeps users.email and users.phone in line
// (ACC-23, ACC-152) under the member's identities lock; an unlinked Apple identity gives its
// grant back to Apple too (ACC-63). LAST_IDENTITY when it is the only one, NOT_FOUND when it is
// not the member's.
type UnlinkIdentity struct {
	store UnlinkIdentityStore
	d     Deps
	sched purgeScheduler
}

// NewUnlinkIdentity returns the use case.
func NewUnlinkIdentity(store UnlinkIdentityStore, d Deps) *UnlinkIdentity {
	return &UnlinkIdentity{store: store, d: d, sched: purgeScheduler{d}}
}

// Run unlinks the identity.
func (u *UnlinkIdentity) Run(ctx context.Context, userID, identityID string) error {
	var removed authport.UserIdentity
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.d.Identities.LockIdentities(ctx, userID); err != nil {
			return err
		}
		identities, err := u.d.Identities.Identities(ctx, userID)
		if err != nil {
			return err
		}
		idx := -1
		for i := range identities {
			if identities[i].ID == identityID {
				idx = i
			}
		}
		if idx < 0 {
			return model.ErrNotFound
		}
		if len(identities) <= 1 {
			return model.ErrLastIdentity
		}
		removed = identities[idx]
		if err := u.d.Identities.DeleteIdentity(ctx, removed.ID); err != nil {
			return err
		}
		rest := append(append([]authport.UserIdentity{}, identities[:idx]...), identities[idx+1:]...)
		fields := map[string]any{}
		if email := contactEmail(rest); email != "" {
			fields["email"] = email
		} else if removed.Provider != string(enum.AuthProviderPhone) {
			// No email left (only a phone remains): the placeholder (ACC-152).
			fields["email"] = model.PhoneUserEmail(userID)
		}
		if removed.Provider == string(enum.AuthProviderPhone) {
			fields["phone"] = nil
		}
		return u.store.UpdateUser(ctx, userID, fields)
	})
	if err != nil {
		return err
	}
	if removed.RefreshTokenEnc != nil && removed.ClientID != nil {
		u.sched.scheduleAppleRevoke(ctx, *removed.RefreshTokenEnc, *removed.ClientID)
	}
	return nil
}
