package biz

import (
	"context"

	usersport "api/module/users/port"
)

// Accounts reads the account behind an app account token (users).
type Accounts interface {
	// Account is the member's account, or nil when there is no such member.
	Account(ctx context.Context, userID string) (*usersport.SubscriptionAccount, error)
}

// DemoMembers tells which members are demo members, left out of the revenue metrics (users).
type DemoMembers interface {
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}
