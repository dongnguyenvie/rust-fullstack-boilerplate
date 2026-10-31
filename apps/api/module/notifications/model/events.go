package model

// Payloads of the events this module listens to. The topics are the publishers' port constants
// (ENG-91, bound in module.go); the publishers send JSON with camelCase fields and RFC 3339
// times, and each struct below is the part this module reads.

// SignedOutEvent is: one device signed out or was revoked.
type SignedOutEvent struct {
	UserID   string `json:"userId"`
	DeviceID string `json:"deviceId"`
}

// UserEvent is the payload of signedOutEverywhere, deleted and purged.
type UserEvent struct {
	UserID string `json:"userId"`
}

// MessageSentEvent is: a message became visible to the recipient.
type MessageSentEvent struct {
	MessageID      string  `json:"messageId"`
	ConversationID string  `json:"conversationId"`
	SenderID       string  `json:"senderId"`
	RecipientID    string  `json:"recipientId"`
	Text           *string `json:"text"`
}
