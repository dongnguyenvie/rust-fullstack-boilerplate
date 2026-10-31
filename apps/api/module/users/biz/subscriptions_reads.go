package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/port"
)

// SubscriptionsReadsStore is what the subscriptions reads need from storage.
type SubscriptionsReadsStore interface {
	MembersStore
}

var _ port.SubscriptionsReads = (*SubscriptionsReads)(nil)

// SubscriptionsReads answers the subscriptions module's member reads (SUB-32..35, ADM-40).
type SubscriptionsReads struct{ store SubscriptionsReadsStore }

// NewSubscriptionsReads returns the reads.
func NewSubscriptionsReads(store SubscriptionsReadsStore, _ Deps) *SubscriptionsReads {
	return &SubscriptionsReads{store: store}
}

// Account implements port.SubscriptionsReads.
func (r *SubscriptionsReads) Account(ctx context.Context, userID string) (*port.SubscriptionAccount, error) {
	rows, err := r.store.FindUsers(ctx, []string{userID})
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	u := rows[0]
	return &port.SubscriptionAccount{
		Status: enum.MemberStatus(u.Status), Deleted: u.DeletedAt != nil, CreatedAt: u.CreatedAt,
		OnboardingCompletedAt: u.OnboardingCompletedAt,
	}, nil
}

// DemoAmong implements port.SubscriptionsReads.
func (r *SubscriptionsReads) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := r.store.FindUsers(ctx, ids)
	for i := range rows {
		if rows[i].IsDemo {
			out[rows[i].ID] = true
		}
	}
	return out, err
}
