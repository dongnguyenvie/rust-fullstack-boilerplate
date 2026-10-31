package biz

import (
	"context"

	"api/module/auth/port"
)

// SubscriptionsReadsStore is what the subscriptions reads need from storage.
type SubscriptionsReadsStore interface {
	SubscriptionsSharesDevice(ctx context.Context, a, b string) (bool, error)
}

var _ port.SubscriptionsReads = (*SubscriptionsReads)(nil)

// SubscriptionsReads answers the subscriptions module's session read (SUB-35).
type SubscriptionsReads struct{ store SubscriptionsReadsStore }

// NewSubscriptionsReads returns the reads.
func NewSubscriptionsReads(store SubscriptionsReadsStore) *SubscriptionsReads {
	return &SubscriptionsReads{store: store}
}

// SharesDevice implements port.SubscriptionsReads.
func (r *SubscriptionsReads) SharesDevice(ctx context.Context, a, b string) (bool, error) {
	return r.store.SubscriptionsSharesDevice(ctx, a, b)
}
