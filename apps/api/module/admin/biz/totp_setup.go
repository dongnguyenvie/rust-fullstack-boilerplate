package biz

import (
	"context"

	"api/common/apperror"
	"api/module/admin/model"
)

// TotpSetupStore is what the authenticator setup needs from storage.
type TotpSetupStore interface {
	accountReader
	SavePendingTotp(ctx context.Context, id, secretEnc string) error
}

// TotpSetupResult is the secret of a new authenticator.
type TotpSetupResult struct {
	OtpauthURI string
	Secret     string
}

// TotpSetup makes a fresh secret for the first sign-in; it is active only after TotpConfirm.
type TotpSetup struct {
	store TotpSetupStore
	d     Deps
}

// NewTotpSetup returns the use case.
func NewTotpSetup(store TotpSetupStore, d Deps) *TotpSetup { return &TotpSetup{store: store, d: d} }

// Run stores a pending secret for the challenge's admin and returns it with its otpauth URI.
func (u *TotpSetup) Run(ctx context.Context, challenge string) (TotpSetupResult, error) {
	admin, err := adminForChallenge(ctx, u.d, u.store, challenge, model.PurposeEnrol)
	if err != nil {
		return TotpSetupResult{}, err
	}
	if admin.TotpEnabledAt != nil {
		return TotpSetupResult{}, model.ErrTotpAlreadyEnrolled
	}
	secret, uri, err := newSecret(admin.Email)
	if err != nil {
		return TotpSetupResult{}, apperror.Internal(err)
	}
	enc, err := u.d.Cipher.Encrypt(secret)
	if err != nil {
		return TotpSetupResult{}, apperror.Internal(err)
	}
	if err := u.store.SavePendingTotp(ctx, admin.ID, enc); err != nil {
		return TotpSetupResult{}, apperror.Internal(err)
	}
	return TotpSetupResult{OtpauthURI: uri, Secret: secret}, nil
}
