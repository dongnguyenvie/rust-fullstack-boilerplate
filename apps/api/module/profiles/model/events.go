package model

// Topics of the users module the profiles module listens to (the NestJS users.events.ts names).
// TODO(HF-2.3): read them from module/users/port once it re-exports its events.
const (
	TopicUserOnboarded = "users.onboarded"
	TopicUserPurged    = "users.purged"
)

// UserLifecycle is the payload of the users lifecycle events.
type UserLifecycle struct {
	UserID string `json:"userId"`
}
