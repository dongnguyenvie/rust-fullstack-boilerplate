// Package port is what other modules may use of the chats module: moderation resolves chat
// photos, the notifications push gate reads conversations, viewing presence, unread counts and call
// state, safety reads the conversation of a reported pair and its last messages, and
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

// Conversation is the state of one conversation (the push gate, NTF-1).
type Conversation struct {
	ID        string
	MatchID   string
	MemberIDs []string
	ClosedAt  *time.Time
}

// EvidenceMessage is a message kept as report evidence (SAF-34): every kind, deleted and unsent
// ones included, with the object keys of its media.
type EvidenceMessage struct {
	ID              string
	SenderID        string
	Kind            string
	Text            *string
	CreatedAt       time.Time
	PhotoStatus     *string
	PhotoKey        *string
	PhotoBucket     *string
	GifURL          *string
	VoiceKey        *string
	VoiceBucket     *string
	VoiceDurationMs *int
	UnsentAt        *time.Time
}

// Chats is the chats module for other modules.
type Chats interface {
	// Conversation reads one conversation; ok false when it is gone.
	Conversation(ctx context.Context, conversationID string) (c Conversation, ok bool, err error)
	// OfPair is the conversation of the pair's match, "" when there is none (SAF-34).
	OfPair(ctx context.Context, a, b string) (string, error)
	// LastMessages is the last limit messages of the conversation, oldest first (SAF-34).
	LastMessages(ctx context.Context, conversationID string, limit int) ([]EvidenceMessage, error)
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
