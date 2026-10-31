package biz

import (
	"context"
	"errors"

	authport "api/module/auth/port"
	"api/module/users/model"
)

// ConfirmPhoneChange adds or replaces the phone identity and returns the new E.164 number
// (ACC-157, ACC-158 step 2); the old number gets a notice.
type ConfirmPhoneChange struct {
	store ContactChangeStore
	d     Deps
	cc    contactChange
}

// NewConfirmPhoneChange returns the use case.
func NewConfirmPhoneChange(store ContactChangeStore, d Deps) *ConfirmPhoneChange {
	return &ConfirmPhoneChange{store: store, d: d, cc: contactChange{store, d}}
}

// Run verifies the code and changes the number.
func (u *ConfirmPhoneChange) Run(ctx context.Context, userID, code string) (string, error) {
	p, ok, err := u.cc.pending().Get(ctx, phoneChangeKey(userID))
	if err != nil {
		return "", err
	}
	if !ok {
		return "", model.ErrOtpExpired
	}
	phone, err := u.d.Accounts.VerifyPhoneOtp(ctx, p.ChallengeID, code)
	if err != nil {
		return "", err
	}
	if err := u.cc.assertPhoneAvailable(ctx, userID, phone); err != nil {
		return "", err
	}
	var previous, locale string
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.d.Identities.LockIdentities(ctx, userID); err != nil {
			return err
		}
		var err error
		if previous, err = u.d.Identities.SetPhoneIdentity(ctx, userID, phone, u.d.Clock.Now()); err != nil {
			return err
		}
		if err := u.store.UpdateUser(ctx, userID, map[string]any{"phone": phone}); err != nil {
			return err
		}
		m, err := u.store.FindUser(ctx, userID)
		if err != nil {
			return err
		}
		if m != nil {
			locale = m.Locale
		}
		return nil
	})
	if errors.Is(err, authport.ErrIdentityConflict) || errors.Is(err, ErrConflict) {
		return "", model.ErrIdentityInUse
	}
	if err != nil {
		return "", err
	}
	if err := u.d.Cache.Delete(ctx, phoneChangeKey(userID)); err != nil {
		u.d.Log.WarnContext(ctx, "users: pending phone change not cleared", "err", err)
	}
	u.d.Log.InfoContext(ctx, "phone_changed", "userId", userID)
	if previous != "" && previous != phone {
		// Not awaited, so a slow gateway never delays the change.
		go u.d.Accounts.SendPhoneChangedNotice(context.WithoutCancel(ctx), previous, phone, localeOf(locale))
	}
	return phone, nil
}
