package biz

import (
	"context"

	"api/common/apperror"
	"api/module/admin/model"
)

// ListAccountsStore is what the account list needs from storage.
type ListAccountsStore interface {
	List(ctx context.Context) ([]model.Account, error)
}

// ListAccounts lists the staff accounts (admin:write).
type ListAccounts struct {
	store ListAccountsStore
}

// NewListAccounts returns the use case.
func NewListAccounts(store ListAccountsStore, _ Deps) *ListAccounts {
	return &ListAccounts{store: store}
}

// Run returns every account, oldest first.
func (u *ListAccounts) Run(ctx context.Context) ([]Account, error) {
	rows, err := u.store.List(ctx)
	if err != nil {
		return nil, apperror.Internal(err)
	}
	out := make([]Account, len(rows))
	for i := range rows {
		out[i] = accountOf(&rows[i])
	}
	return out, nil
}
