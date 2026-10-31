package model

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "profiles"

// UserLifecycle is the payload of the users lifecycle events.
type UserLifecycle struct {
	UserID string `json:"userId"`
}
