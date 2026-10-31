package biz

import "time"

// ExportMessage is one message the member sent, in messages.json (ACC-141); MatchID lets the
// export name the recipient by first name.
type ExportMessage struct {
	ID             string    `json:"id"`
	ConversationID string    `json:"conversationId"`
	MatchID        string    `json:"-"`
	Kind           string    `json:"kind"`
	Text           *string   `json:"text"`
	SentAt         time.Time `json:"sentAt"`
}
