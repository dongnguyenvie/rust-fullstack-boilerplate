package model

// UserPurgedEvent is the part of users.purged this module reads (ACC-61).
type UserPurgedEvent struct {
	UserID string `json:"userId"`
}
