// Package port is what other modules read from subscriptions.
package port

import (
	"context"

	"api/internal/enum"
)

// UsersReads answers the users module's admin member search, one query per call.
type UsersReads interface {
	// PaidAmong is the set of ids with a current (active or grace) entitlement of tier; "" is
	// any paid tier.
	PaidAmong(ctx context.Context, ids []string, tier enum.SubscriptionTier) (map[string]bool, error)
}
