package model

// SessionEnded is the part of the auth, users and moderation events this module reads.
type SessionEnded struct {
	UserID string `json:"userId"`
	Type   string `json:"type"`
	// SessionID is set by auth.signedOut: only that session's sockets close.
	SessionID string `json:"sessionId"`
}
