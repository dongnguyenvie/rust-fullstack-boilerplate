package model

import "time"

// ExportMessage is one message the member sent, in messages.json of the data export (ACC-141), a
// file format like an event payload; RecipientID lets the export name the recipient by first name.
type ExportMessage struct {
	ID             string    `json:"id"`
	ConversationID string    `json:"conversationId"`
	RecipientID    string    `json:"-"`
	Kind           string    `json:"kind"`
	Text           *string   `json:"text"`
	SentAt         time.Time `json:"sentAt"`
}
