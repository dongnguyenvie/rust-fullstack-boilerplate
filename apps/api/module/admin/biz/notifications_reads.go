package biz

import (
	"context"

	"api/module/admin/model"
	"api/module/admin/port"
)

// NotificationsReadsStore is what the notifications reads need from storage.
type NotificationsReadsStore interface {
	// AccountByID returns nil, nil for an unknown account.
	AccountByID(ctx context.Context, id string) (*model.Account, error)
}

var _ port.NotificationsReads = (*NotificationsReads)(nil)

// NotificationsReads answers the notifications module's reads of staff accounts (MKT-13).
type NotificationsReads struct{ store NotificationsReadsStore }

// NewNotificationsReads returns the reads.
func NewNotificationsReads(store NotificationsReadsStore) *NotificationsReads {
	return &NotificationsReads{store: store}
}

// AdminEmail implements port.NotificationsReads.
func (r *NotificationsReads) AdminEmail(ctx context.Context, adminID string) (string, bool, error) {
	a, err := r.store.AccountByID(ctx, adminID)
	if err != nil || a == nil {
		return "", false, err
	}
	return a.Email, true, nil
}
