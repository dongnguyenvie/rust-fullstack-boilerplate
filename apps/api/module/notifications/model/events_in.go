package model

import "time"

// Topics this module consumes on the pubsub component. The names and payloads are the ones of the
// NestJS *.events.ts files; the HF-3 modules (auth and users in HF-2.3) publish the same names as
// JSON with camelCase fields and RFC 3339 times.
const (
	TopicSignedOut           = "auth.signedOut"
	TopicSignedOutEverywhere = "auth.signedOutEverywhere"
	TopicUserDeleted         = "users.deleted"
	TopicUserPurged          = "users.purged"
	TopicMatchCreated        = "matches.created"
	TopicMatchExtended       = "matches.extended"
	TopicMessageSent         = "chats.messageSent"
	TopicCallRinging         = "chats.callRinging"
	TopicCallMissed          = "chats.callMissed"
	TopicSuperLiked          = "swipes.superLiked"
	TopicVerificationDecided = "moderation.verificationDecided"
)

// SignedOutEvent is: one device signed out or was revoked.
type SignedOutEvent struct {
	UserID   string `json:"userId"`
	DeviceID string `json:"deviceId"`
}

// UserEvent is the payload of signedOutEverywhere, deleted and purged.
type UserEvent struct {
	UserID string `json:"userId"`
}

// MatchCreatedEvent is: a mutual like created a match.
type MatchCreatedEvent struct {
	MatchID    string     `json:"matchId"`
	UserLowID  string     `json:"userLowId"`
	UserHighID string     `json:"userHighId"`
	ExpiresAt  *time.Time `json:"expiresAt"`
}

// MatchExtendedEvent is: MAT-64, a member extended the expiry.
type MatchExtendedEvent struct {
	MatchID    string    `json:"matchId"`
	UserLowID  string    `json:"userLowId"`
	UserHighID string    `json:"userHighId"`
	ExpiresAt  time.Time `json:"expiresAt"`
}

// MessageSentEvent is: a message became visible to the recipient.
type MessageSentEvent struct {
	MessageID      string  `json:"messageId"`
	ConversationID string  `json:"conversationId"`
	MatchID        string  `json:"matchId"`
	SenderID       string  `json:"senderId"`
	RecipientID    string  `json:"recipientId"`
	Text           *string `json:"text"`
}

// CallEvent is the payload of callRinging and callMissed (CHA-116, CHA-117).
type CallEvent struct {
	CallID         string `json:"callId"`
	ConversationID string `json:"conversationId"`
	CallerID       string `json:"callerId"`
	CalleeID       string `json:"calleeId"`
}

// SwipeEvent is: a super like (NTF-4).
type SwipeEvent struct {
	SwipeID  string  `json:"swipeId"`
	SwiperID string  `json:"swiperId"`
	TargetID string  `json:"targetId"`
	MatchID  *string `json:"matchId"`
}

// VerificationDecidedEvent is: NTF-27.
type VerificationDecidedEvent struct {
	RequestID string `json:"requestId"`
	UserID    string `json:"userId"`
	Approved  bool   `json:"approved"`
}
