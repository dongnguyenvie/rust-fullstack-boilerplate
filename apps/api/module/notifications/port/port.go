// Package port is the contract between the notifications module and the modules that own the data
// a push depends on (members, blocks, matches, chats, calls, swipes, verification).
package port

import (
	"context"

	"api/internal/enum"
)

// PushJob is one queued notification. Whether it is still wanted is decided when it runs.
type PushJob struct {
	Type                  enum.NotificationType `json:"type"`
	RecipientID           string                `json:"recipientId"`
	ActorID               string                `json:"actorId"`
	MatchID               string                `json:"matchId,omitempty"`
	ConversationID        string                `json:"conversationId,omitempty"`
	CallID                string                `json:"callId,omitempty"`
	VerificationRequestID string                `json:"verificationRequestId,omitempty"`
	Text                  string                `json:"text,omitempty"`
	// ExpiresAtMs is the match expiry a match_expiring reminder was queued for (epoch ms).
	ExpiresAtMs int64 `json:"expiresAt,omitempty"`
}

// PushContext is what a delivery needs once the quiet rules passed.
type PushContext struct {
	RecipientLocale string
	// ActorName is the first name shown; empty for a super like (DIS-42) and a verification result.
	ActorName string
	// Approved is the outcome of a verification_decided push.
	Approved bool
}

// PushGate applies the quiet rules of notifications.md at send time, so a push that became
// pointless (blocked pair, ended match, conversation open, call no longer ringing, super like
// rewound, member hidden or banned) is dropped instead of sent. It is implemented over the members,
// matches, chats, swipes and moderation data in internal/app.
type PushGate interface {
	// Allow returns the context of the push, or false when it must be skipped.
	Allow(ctx context.Context, job PushJob) (PushContext, bool, error)
	// Badge is the total unread messages of the member (NTF-5), nil when unknown.
	Badge(ctx context.Context, userID string) (*int, error)
}
