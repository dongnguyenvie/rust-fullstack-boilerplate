package app

import (
	"context"

	usersport "api/module/users/port"
)

// subscriptionsLate holds the users reads that subscriptions needs but cannot take at build time:
// users takes subscriptions' entitlements, so it is built after it. modules sets them once users
// is built, and every call happens after startup (ENG-570: no no-op stands in, a call before
// that is a wiring bug and panics).
type subscriptionsLate struct {
	reads     usersport.SubscriptionsReads
	passports usersport.Passports
}

// subscriptionsUsers gives subscriptions the users module's account reads, demo members and
// passport reset (SUB-32..35, ADM-40, DIS-115).
type subscriptionsUsers struct{ late *subscriptionsLate }

func (u subscriptionsUsers) Account(ctx context.Context, userID string) (*usersport.SubscriptionAccount, error) {
	return u.late.reads.Account(ctx, userID)
}

func (u subscriptionsUsers) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return u.late.reads.DemoAmong(ctx, ids)
}

func (u subscriptionsUsers) ClearPassport(ctx context.Context, userID string) error {
	return u.late.passports.ClearPassport(ctx, userID)
}
