// Package port is what other modules may use of the chats module: moderation resolves chat
// photos, the notifications push gate reads viewing presence, unread counts and call state, and
// matches shows the conversation part of a match row (MAT-21).
package port

import (
	"context"
	"time"
)

// LastMessage is the preview of a conversation's last message on a match row.
type LastMessage struct {
	ID        string
	SenderID  string
	Kind      string
	Text      *string
	Mine      bool
	CreatedAt time.Time
}

// MatchSummary is MAT-21 for one member: the conversation (nil once the match ended), its last
// message (nil before the first) and the unread count.
type MatchSummary struct {
	ConversationID *string
	LastMessage    *LastMessage
	UnreadCount    int
}

// Chats is the chats module for other modules.
type Chats interface {
	// ResolvePhoto is CHA-8: the screening result of a chat photo message.
	ResolvePhoto(ctx context.Context, messageID string, approved bool) error
	// IsViewing is NTF-2: whether the member has the conversation open right now.
	IsViewing(ctx context.Context, userID, conversationID string) bool
	// UnreadMessages is the member's total unread messages (CHA-20, the NTF-5 badge).
	UnreadMessages(ctx context.Context, userID string) (int, error)
	// CallRinging reports whether a call is still ringing.
	CallRinging(ctx context.Context, callID string) (bool, error)
	// MatchSummary is MAT-21; the conversation is opened on demand for an active match.
	MatchSummary(ctx context.Context, userID, matchID string) (MatchSummary, error)
}
