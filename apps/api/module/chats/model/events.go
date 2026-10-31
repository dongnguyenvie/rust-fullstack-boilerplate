package model

import (
	"time"

	"api/internal/enum"
)

// Domain events this module publishes (component/events, written in the transaction of the
// change, ENG-91): JSON payloads with camelCase fields.
const (
	// TopicMessageSent is: a message became visible to the recipient (text at once, a photo once
	// approved). Notifications (NTF-2) and analytics listen.
	TopicMessageSent = "chats.messageSent"
	// TopicPhotoPending is CHA-8 / MOD-11: a photo message waits for screening; moderation listens
	// and calls the chats port's ResolvePhoto.
	TopicPhotoPending = "chats.photoPending"
)

// MessageSentEvent is the payload of chats.messageSent.
type MessageSentEvent struct {
	MessageID      string           `json:"messageId"`
	ConversationID string           `json:"conversationId"`
	SenderID       string           `json:"senderId"`
	RecipientID    string           `json:"recipientId"`
	Kind           enum.MessageKind `json:"kind"`
	// Text is the push preview: the first 80 characters, null for a photo.
	Text *string `json:"text"`
	// First is true for the first message of the conversation (analytics first_message_sent).
	First     bool      `json:"first"`
	CreatedAt time.Time `json:"createdAt"`
}

// PhotoPendingEvent is the payload of chats.photoPending.
type PhotoPendingEvent struct {
	MessageID  string `json:"messageId"`
	SenderID   string `json:"senderId"`
	StorageKey string `json:"storageKey"`
	Bucket     string `json:"bucket"`
}

// Realtime event types (the envelope `type` on GET /v1/realtime, ENG-38), one per event of this module.
const (
	EventMessageAdded     = "messageAdded"
	EventMessageUnsent    = "messageUnsent"
	EventTypingChanged    = "typingChanged"
	EventConversationRead = "conversationRead"
)

// TopicChatConversationOpened is published by the chats module, in the transaction of the change,
// when createConversation opens a new conversation (CHA-124); returning an existing one publishes
// nothing.
const TopicChatConversationOpened = "chats.conversationOpened"

// ChatConversationOpenedEvent is the payload of TopicChatConversationOpened: ids only (ENG-91).
type ChatConversationOpenedEvent struct {
	ConversationID string `json:"conversationId"`
	// OpenedBy is the member who called createConversation; MemberID is the other member.
	OpenedBy string `json:"openedBy"`
	MemberID string `json:"memberId"`
}
