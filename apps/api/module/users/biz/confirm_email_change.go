package biz

import (
	"context"
	"errors"

	authport "api/module/auth/port"
	"api/module/users/model"
)

// ConfirmEmailChange replaces (or adds, ACC-48) the email identity, notifies the old address and
// returns the new one (ACC-47 step 2).
type ConfirmEmailChange struct {
	store ContactChangeStore
	d     Deps
	cc    contactChange
}

// NewConfirmEmailChange returns the use case.
func NewConfirmEmailChange(store ContactChangeStore, d Deps) *ConfirmEmailChange {
	return &ConfirmEmailChange{store: store, d: d, cc: contactChange{store, d}}
}

// Run verifies the code and changes the address.
func (u *ConfirmEmailChange) Run(ctx context.Context, userID, code string) (string, error) {
	p, ok, err := u.cc.pending().Get(ctx, emailChangeKey(userID))
	if err != nil {
		return "", err
	}
	if !ok {
		return "", model.ErrOtpExpired
	}
	email, err := u.d.Accounts.VerifyEmailOtp(ctx, p.ChallengeID, code)
	if err != nil {
		return "", err
	}
	if err := u.cc.assertEmailAvailable(ctx, userID, email); err != nil {
		return "", err
	}
	var previous, locale string
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.d.Identities.LockIdentities(ctx, userID); err != nil {
			return err
		}
		m, err := u.store.FindUser(ctx, userID)
		if err != nil {
			return err
		}
		if m == nil {
			return model.ErrNotFound
		}
		locale, previous = m.Locale, m.Email
		if prev, err := u.d.Identities.SetEmailIdentity(ctx, userID, email, u.d.Clock.Now()); err != nil {
			return err
		} else if prev != "" {
			previous = prev
		}
		// ACC-23: the email identity is the contact address.
		return u.store.UpdateUser(ctx, userID, map[string]any{"email": email})
	})
	if errors.Is(err, authport.ErrIdentityConflict) || errors.Is(err, ErrConflict) {
		return "", model.ErrIdentityInUse
	}
	if err != nil {
		return "", err
	}
	if err := u.d.Cache.Delete(ctx, emailChangeKey(userID)); err != nil {
		u.d.Log.WarnContext(ctx, "users: pending email change not cleared", "err", err)
	}
	if previous != "" && previous != email && !isPlaceholderEmail(previous) {
		if err := u.d.Mail.Send(ctx, "email-changed-notice", previous, map[string]any{"locale": string(localeOf(locale))}); err != nil {
			u.d.Log.WarnContext(ctx, "email change notice failed", "userId", userID, "err", err)
		}
	}
	u.d.Log.InfoContext(ctx, "email_changed", "userId", userID)
	return email, nil
}
