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
// account behind a referral (SUB-32..35) and the demo members the revenue metrics leave out
// (ADM-40).
type SubscriptionsReads interface {
	// Account is the member's account, or nil when there is no such member.
	Account(ctx context.Context, userID string) (*SubscriptionAccount, error)
	// DemoAmong is the set of ids that are demo members.
	DemoAmong(ctx context.Context, ids []string) (map[string]bool, error)
}
