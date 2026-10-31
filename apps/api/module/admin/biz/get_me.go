package biz

import (
	"context"

	"api/common/apperror"
	"api/module/admin/model"
)

// GetMeStore is what the admin profile needs from storage.
type GetMeStore interface{ accountReader }

// GetMe is the signed-in admin as the console needs it.
type GetMe struct{ store GetMeStore }

// NewGetMe returns the use case.
func NewGetMe(store GetMeStore, _ Deps) *GetMe { return &GetMe{store: store} }

// Run returns the account of the request.
func (u *GetMe) Run(ctx context.Context, adminID string) (Me, error) {
	admin, err := u.store.AccountByID(ctx, adminID)
	if err != nil {
		return Me{}, apperror.Internal(err)
	}
	if admin == nil {
		return Me{}, model.ErrNotFound
	}
	return meOf(admin), nil
}
