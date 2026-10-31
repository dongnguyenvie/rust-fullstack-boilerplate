package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/module/admin/model"
)

// ResetTotpStore is what resetting an authenticator needs from storage. ResetTotp also revokes
// the sessions of the admin, in the same transaction.
type ResetTotpStore interface {
	Tx
	targetStore
	ResetTotp(ctx context.Context, id string, at time.Time) (*model.Account, error)
}

// ResetTotp is for a lost authenticator and recovery codes: the admin enrols again at the next
// sign-in (ACC-85, `admin:write`).
type ResetTotp struct {
	store ResetTotpStore
	d     Deps
}

// NewResetTotp returns the use case.
func NewResetTotp(store ResetTotpStore, d Deps) *ResetTotp { return &ResetTotp{store: store, d: d} }

// Run clears the authenticator and the recovery codes of the account.
func (u *ResetTotp) Run(ctx context.Context, actor reqctx.Admin, id string) (Account, error) {
	if _, err := adminTarget(ctx, u.store, id); err != nil {
		return Account{}, err
	}
	var updated *model.Account
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = u.store.ResetTotp(ctx, id, u.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return recordAccountChange(ctx, u.d, actor, id, model.ActionTotpReset, nil, nil)
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}
