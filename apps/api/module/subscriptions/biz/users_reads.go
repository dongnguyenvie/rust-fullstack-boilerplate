package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/subscriptions/port"
)

// UsersReadsStore is the persistence of UsersReads.
type UsersReadsStore interface {
	// PaidAmong are the ids of ids with a current entitlement of tier (any paid tier when empty).
	PaidAmong(ctx context.Context, ids []string, tier enum.SubscriptionTier, now time.Time) ([]string, error)
}

// UsersReads implements port.UsersReads.
type UsersReads struct {
	store UsersReadsStore
	d     Deps
}

var _ port.UsersReads = (*UsersReads)(nil)

// NewUsersReads builds the reads.
func NewUsersReads(store UsersReadsStore, d Deps) *UsersReads { return &UsersReads{store: store, d: d} }

// PaidAmong implements port.UsersReads.
func (u *UsersReads) PaidAmong(ctx context.Context, ids []string, tier enum.SubscriptionTier) (map[string]bool, error) {
	out := map[string]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	found, err := u.store.PaidAmong(ctx, ids, tier, u.d.Clock.Now())
	for _, id := range found {
		out[id] = true
	}
	return out, err
}
