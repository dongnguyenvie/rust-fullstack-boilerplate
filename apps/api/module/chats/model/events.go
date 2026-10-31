package model

import (
	"time"

	"api/internal/enum"
)

// Domain events this module publishes on the pubsub component, after commit: the names and
// payloads of the NestJS chats.events.ts, as JSON with camelCase fields.
const (
	// TopicMessageSent is: a message became visible to the recipient (text at once, a photo once
	// approved). Notifications (NTF-2), analytics and matches (MAT-61) listen.
	TopicMessageSent = "chats.messageSent"
	// TopicSpamSuspected is CHA-32: the same text went to too many conversations; safety listens.
	TopicSpamSuspected = "chats.spamSuspected"
	// TopicPhotoPending is CHA-8 / MOD-11: a photo message waits for screening; moderation listens
	// and calls the chats port's ResolvePhoto.
	TopicPhotoPending = "chats.photoPending"
	// TopicSentAnyway is CHA-65: "Send anyway" on a risky text; ids only. Safety counts them.
	TopicSentAnyway = "chats.sentAnyway"
	// TopicCallRinging and TopicCallMissed are CHA-116, CHA-117; notifications listens.
	TopicCallRinging = "chats.callRinging"
	TopicCallMissed  = "chats.callMissed"
)

// Topics this module consumes (published by matches, HF-3.2).
const (
	TopicMatchCreated   = "matches.created"
	TopicMatchUnmatched = "matches.unmatched"
)

// MessageSentEvent is the payload of chats.messageSent.
type MessageSentEvent struct {
	MessageID      string           `json:"messageId"`
	ConversationID string           `json:"conversationId"`
	MatchID        string           `json:"matchId"`
	SenderID       string           `json:"senderId"`
	RecipientID    string           `json:"recipientId"`
	Kind           enum.MessageKind `json:"kind"`
	// Text is the push preview: the first 80 characters, null for a photo, GIF or voice note.
	Text *string `json:"text"`
	// First is true for the first message of the conversation (analytics first_message_sent).
	First     bool      `json:"first"`
	CreatedAt time.Time `json:"createdAt"`
}

// SpamSuspectedEvent is the payload of chats.spamSuspected.
type SpamSuspectedEvent struct {
	UserID         string `json:"userId"`
	ConversationID string `json:"conversationId"`
}

// PhotoPendingEvent is the payload of chats.photoPending.
type PhotoPendingEvent struct {
	MessageID  string `json:"messageId"`
	SenderID   string `json:"senderId"`
	StorageKey string `json:"storageKey"`
	Bucket     string `json:"bucket"`
}

// SentAnywayEvent is the payload of chats.sentAnyway.
type SentAnywayEvent struct {
	UserID         string `json:"userId"`
	ConversationID string `json:"conversationId"`
	MessageID      string `json:"messageId"`
}

// CallEvent is the payload of chats.callRinging and chats.callMissed.
type CallEvent struct {
	CallID         string `json:"callId"`
	ConversationID string `json:"conversationId"`
	CallerID       string `json:"callerId"`
	CalleeID       string `json:"calleeId"`
}

// MatchCreatedEvent is the part of matches.created this module reads.
type MatchCreatedEvent struct {
	MatchID    string `json:"matchId"`
	UserLowID  string `json:"userLowId"`
	UserHighID string `json:"userHighId"`
}

// MatchUnmatchedEvent is the part of matches.unmatched this module reads.
type MatchUnmatchedEvent struct {
	MatchID string `json:"matchId"`
}

// Realtime event types (the envelope `type` on GET /v1/realtime, ENG-38), one per former GraphQL
// subscription of this module.
const (
	EventMessageAdded     = "messageAdded"
	EventMessageUnsent    = "messageUnsent"
	EventTypingChanged    = "typingChanged"
	EventConversationRead = "conversationRead"
	EventCallChanged      = "callChanged"
)

// Jobs of the chats lane.
const (
	// JobCallTimeout is the delayed `chats.call-timeout` (CHA-110, CHA-113).
	JobCallTimeout = "chats.call-timeout"
	// JobRetention is `housekeeping.chats-retention` (CHA-27, CHA-93), daily at 03:00 UTC.
	JobRetention         = "housekeeping.chats-retention"
	RetentionScheduleID  = "chats-retention"
	RetentionSchedule    = "0 3 * * *"
	CallTimeoutRing      = "ring"
	CallTimeoutTimeLimit = "limit"
)

// CallTimeoutJob is the payload of chats.call-timeout: `ring` (still ringing after 30 s → MISSED)
// or `limit` (still ongoing after 2 h → ENDED).
type CallTimeoutJob struct {
	CallID string `json:"callId"`
	Kind   string `json:"kind"`
}
