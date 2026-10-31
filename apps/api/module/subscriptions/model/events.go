package model

import "api/internal/enum"

// Domain events on pubsub, published after commit.
const (
	// TopicStarted is a member going from the free plan to a paid one.
	TopicStarted = "subscriptions.started"
	// TopicEnded is a member's last paid plan ending (expiry, refund or revoke); users sends a
	// passporting member home (DIS-115).
	TopicEnded = "subscriptions.ended"
)

// UserPurgedEvent is the part of users.purged this module reads.
type UserPurgedEvent struct {
	UserID string `json:"userId"`
}

// SubscriptionEvent is the payload of TopicStarted and TopicEnded.
type SubscriptionEvent struct {
	UserID string `json:"userId"`
	// Plan is the new plan (started) or the plan that ended (ended).
	Plan      enum.SubscriptionTier `json:"plan"`
	ProductID *string               `json:"productId"`
	Store     *string               `json:"store"`
}
