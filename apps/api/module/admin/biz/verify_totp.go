package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/module/admin/model"
)

// VerifyTotpStore is what sign-in step 2 needs from storage.
type VerifyTotpStore interface {
	accountReader
	failureStore
	stepStore
	sessionStarter
	// UseRecoveryCode marks an unused code used; false when none matched.
	UseRecoveryCode(ctx context.Context, adminID, codeHash string, at time.Time) (bool, error)
}

// VerifyTotp is step 2 for an enrolled admin: an authenticator code or one recovery code.
type VerifyTotp struct {
	store VerifyTotpStore
	d     Deps
}

// NewVerifyTotp returns the use case.
func NewVerifyTotp(store VerifyTotpStore, d Deps) *VerifyTotp { return &VerifyTotp{store: store, d: d} }

// Run checks the code against the challenge's admin and opens the session.
func (u *VerifyTotp) Run(ctx context.Context, challenge, code string) (Session, error) {
	admin, err := adminForChallenge(ctx, u.d, u.store, challenge, model.PurposeVerify)
	if err != nil {
		return Session{}, err
	}
	if err := assertNotLocked(u.d, admin); err != nil {
		return Session{}, err
	}
	ok := false
	if admin.TotpSecretEnc != nil {
		secret, err := u.d.Cipher.Decrypt(*admin.TotpSecretEnc)
		if err != nil {
			return Session{}, apperror.Internal(err)
		}
		if ok, err = claimCode(ctx, u.d, u.store, admin.ID, secret, code); err != nil {
			return Session{}, err
		}
	}
	if !ok {
		used, err := u.store.UseRecoveryCode(ctx, admin.ID, recoveryHash(code), u.d.Clock.Now())
		if err != nil {
			return Session{}, apperror.Internal(err)
		}
		ok = used
	}
	if !ok {
		return Session{}, registerFailure(ctx, u.d, u.store, admin, "totp")
	}
	return startSession(ctx, u.d, u.store, admin)
}
