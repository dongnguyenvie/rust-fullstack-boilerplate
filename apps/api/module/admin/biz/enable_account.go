package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/module/admin/model"
)

// EnableAccountStore is what enabling an account needs from storage.
type EnableAccountStore interface {
	Tx
	targetStore
	Enable(ctx context.Context, id string, at time.Time) (*model.Account, error)
}

// EnableAccount reactivates an account and clears its lock (`admin:write`).
type EnableAccount struct {
	store EnableAccountStore
	d     Deps
}

// NewEnableAccount returns the use case.
func NewEnableAccount(store EnableAccountStore, d Deps) *EnableAccount {
	return &EnableAccount{store: store, d: d}
}

// Run enables the account.
func (u *EnableAccount) Run(ctx context.Context, actor reqctx.Admin, id string) (Account, error) {
	target, err := adminTarget(ctx, u.store, id)
	if err != nil {
		return Account{}, err
	}
	var updated *model.Account
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = u.store.Enable(ctx, id, u.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return recordAccountChange(ctx, u.d, actor, id, model.ActionEnable,
			map[string]string{"status": target.Status}, map[string]string{"status": string(enum.AdminStatusActive)})
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}
