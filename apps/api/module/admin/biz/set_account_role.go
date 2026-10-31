package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/common/validate"
	"api/internal/enum"
	"api/module/admin/model"
)

// SetAccountRoleStore is what a role change needs from storage.
type SetAccountRoleStore interface {
	Tx
	targetStore
	lastAdminStore
	SetRole(ctx context.Context, id, role string, at time.Time) (*model.Account, error)
}

// SetAccountRole changes a role (`admin:write`, ADM-5).
type SetAccountRole struct {
	store SetAccountRoleStore
	d     Deps
}

// NewSetAccountRole returns the use case.
func NewSetAccountRole(store SetAccountRoleStore, d Deps) *SetAccountRole {
	return &SetAccountRole{store: store, d: d}
}

// Run changes a role: nobody changes their own role, and the last active admin cannot be demoted.
func (u *SetAccountRole) Run(ctx context.Context, actor reqctx.Admin, id string, role enum.RoleName) (Account, error) {
	if actor.AdminID == id {
		return Account{}, model.ErrSelfChange
	}
	if !validate.OneOf(role, enum.RoleNameValues...) {
		return Account{}, model.ErrInvalidRole
	}
	target, err := adminTarget(ctx, u.store, id)
	if err != nil {
		return Account{}, err
	}
	if target.Role == string(enum.RoleNameAdmin) && role != enum.RoleNameAdmin {
		if err := assertOtherActiveAdmin(ctx, u.store, id); err != nil {
			return Account{}, err
		}
	}
	var updated *model.Account
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = u.store.SetRole(ctx, id, string(role), u.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return recordAccountChange(ctx, u.d, actor, id, model.ActionRoleSet,
			map[string]string{"role": target.Role}, map[string]string{"role": string(role)})
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}
