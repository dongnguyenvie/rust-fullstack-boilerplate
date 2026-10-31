package app

import (
	"context"

	usersport "api/module/users/port"
)

// subscriptionsLate holds the users reads subscriptions is built before (users takes its
// entitlements: subscriptions ↔ users); modules.go sets them once users is built, and every call
// happens after startup.
type subscriptionsLate struct {
	reads usersport.SubscriptionsReads
}

// subscriptionsUsers gives subscriptions the users module's account reads and demo members
// (ADM-40).
type subscriptionsUsers struct{ late *subscriptionsLate }

func (u subscriptionsUsers) Account(ctx context.Context, userID string) (*usersport.SubscriptionAccount, error) {
	return u.late.reads.Account(ctx, userID)
}

func (u subscriptionsUsers) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return u.late.reads.DemoAmong(ctx, ids)
}
