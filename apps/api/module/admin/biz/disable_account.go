package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/module/admin/model"
)

// DisableAccountStore is what disabling an account needs from storage. Disable also revokes the
// sessions of the admin, in the same transaction.
type DisableAccountStore interface {
	Tx
	targetStore
	lastAdminStore
	Disable(ctx context.Context, id string, at time.Time) (*model.Account, error)
}

// DisableAccount disables an account and ends its sessions at once (`admin:write`).
type DisableAccount struct {
	store DisableAccountStore
	d     Deps
}

// NewDisableAccount returns the use case.
func NewDisableAccount(store DisableAccountStore, d Deps) *DisableAccount {
	return &DisableAccount{store: store, d: d}
}

// Run disables the account; nobody disables themselves, and the last active admin stays.
func (u *DisableAccount) Run(ctx context.Context, actor reqctx.Admin, id string) (Account, error) {
	if actor.AdminID == id {
		return Account{}, model.ErrSelfChange
	}
	target, err := adminTarget(ctx, u.store, id)
	if err != nil {
		return Account{}, err
	}
	if target.Role == string(enum.RoleNameAdmin) && target.Status == string(enum.AdminStatusActive) {
		if err := assertOtherActiveAdmin(ctx, u.store, id); err != nil {
			return Account{}, err
		}
	}
	var updated *model.Account
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = u.store.Disable(ctx, id, u.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return recordAccountChange(ctx, u.d, actor, id, model.ActionDisable,
			map[string]string{"status": target.Status}, map[string]string{"status": string(enum.AdminStatusDisabled)})
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}
