package biz

import (
	"context"

	usersport "api/module/users/port"
)

// Passports sends a passporting member home when the paid plan ends (DIS-115, users).
type Passports interface {
	ClearPassport(ctx context.Context, userID string) error
}

// Accounts reads the account behind a referral and an app account token (users).
type Accounts interface {
	// Account is the member's account, or nil when there is no such member.
	Account(ctx context.Context, userID string) (*usersport.SubscriptionAccount, error)
}

// Devices tells whether two members shared a device (auth, SUB-35).
type Devices interface {
	SharesDevice(ctx context.Context, a, b string) (bool, error)
}

// DemoMembers tells which members are demo members, left out of the revenue metrics (users).
type DemoMembers interface {
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}
