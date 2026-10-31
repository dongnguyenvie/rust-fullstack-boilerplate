package model

// Domain events on pubsub. Modules holding member data listen: drop push tokens,
// delete or anonymise their rows on purge (the registry in module/users/registry.go).
const (
	// TopicDeleted is the member deleted their account (ACC-60).
	TopicDeleted = "users.deleted"
	// TopicRestored is a deleted account restored within the 30 days (ACC-62).
	TopicRestored = "users.restored"
	// TopicPurged is the purge job removed the member's data (ACC-61).
	TopicPurged = "users.purged"
	// TopicOnboarded is onboarding finished; status is now ACTIVE (ACC-182).
	TopicOnboarded = "users.onboarded"
)

// LifecycleEvent is the payload of every users topic.
type LifecycleEvent struct {
	UserID string `json:"userId"`
}
