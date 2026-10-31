package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/component/audit"
	"api/module/admin/model"
)

// TotpConfirmStore is what the authenticator confirmation needs from storage.
type TotpConfirmStore interface {
	accountReader
	failureStore
	stepStore
	sessionStarter
	// EnableTotp replaces the recovery codes and activates the pending secret in one transaction.
	EnableTotp(ctx context.Context, id, secretEnc string, codeHashes []string, at time.Time) (*model.Account, error)
}

// TotpConfirm activates the authenticator, issues the recovery codes (shown once) and the first
// session.
type TotpConfirm struct {
	store TotpConfirmStore
	d     Deps
}

// NewTotpConfirm returns the use case.
func NewTotpConfirm(store TotpConfirmStore, d Deps) *TotpConfirm {
	return &TotpConfirm{store: store, d: d}
}

// Run checks the first code of the pending secret and opens the first session.
func (u *TotpConfirm) Run(ctx context.Context, challenge, code string) (Session, error) {
	admin, err := adminForChallenge(ctx, u.d, u.store, challenge, model.PurposeEnrol)
	if err != nil {
		return Session{}, err
	}
	if err := assertNotLocked(u.d, admin); err != nil {
		return Session{}, err
	}
	if admin.TotpEnabledAt != nil {
		return Session{}, model.ErrTotpAlreadyEnrolled
	}
	if admin.TotpPendingEnc == nil {
		return Session{}, model.ErrChallengeExpired
	}
	secret, err := u.d.Cipher.Decrypt(*admin.TotpPendingEnc)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	ok, err := claimCode(ctx, u.d, u.store, admin.ID, secret, code)
	if err != nil {
		return Session{}, err
	}
	if !ok {
		return Session{}, registerFailure(ctx, u.d, u.store, admin, "totp")
	}
	codes := make([]string, model.RecoveryCodeCount)
	hashes := make([]string, model.RecoveryCodeCount)
	for i := range codes {
		if codes[i], err = newRecoveryCode(); err != nil {
			return Session{}, apperror.Internal(err)
		}
		hashes[i] = recoveryHash(codes[i])
	}
	updated, err := u.store.EnableTotp(ctx, admin.ID, *admin.TotpPendingEnc, hashes, u.d.Clock.Now())
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	_ = recordAudit(ctx, u.d, audit.Event{ActorID: admin.ID, EntityID: admin.ID, Action: model.ActionTotpEnrolled})
	session, err := startSession(ctx, u.d, u.store, updated)
	if err != nil {
		return Session{}, err
	}
	session.RecoveryCodes = codes
	return session, nil
}
