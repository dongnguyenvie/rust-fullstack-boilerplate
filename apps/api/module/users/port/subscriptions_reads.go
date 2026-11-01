package port

import (
	"context"
	"time"

	"api/internal/enum"
)

// SubscriptionAccount is what subscriptions reads about a member's account (SUB-32..35).
type SubscriptionAccount struct {
	Status                enum.MemberStatus
	Deleted               bool
	CreatedAt             time.Time
	OnboardingCompletedAt *time.Time
}

// SubscriptionsReads answers the subscriptions module's member reads, one query per call: the
// account behind a store notification (SUB-32..35).
type SubscriptionsReads interface {
	// Account is the member's account, or nil when there is no such member.
	Account(ctx context.Context, userID string) (*SubscriptionAccount, error)
}
