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
