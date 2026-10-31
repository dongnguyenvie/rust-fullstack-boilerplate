package model

// SessionEnded is the part of the auth, users and moderation events this module reads.
type SessionEnded struct {
	UserID string `json:"userId"`
	Type   string `json:"type"`
}
