// Package biz is the chats module's use cases, one file each: the conversation of a pair opened
// through the ConversationGate (CHA-123..126), the reads (CHA-15, CHA-20..23), messages, photos and unsend
// (CHA-5..9, CHA-90..93), read receipts, typing and viewing presence (CHA-16..19, NTF-2) and
// retention (CHA-27, CHA-93). Every member call checks reachability first (CHA-29, reader.go).
package biz

import (
	"context"
	"log/slog"

	"api/common/clock"
	"api/component/cache"
	"api/component/events"
	"api/component/observability"
	"api/component/queue"
	"api/component/ratelimit"
)

// Store is the chats storage: every use case's store (storage.Store implements it).
type Store interface {
	ReaderStore
	ConversationsStore
	ConversationStore
	MessagesStore
	UnreadSummaryStore
	CreateConversationStore
	SendMessageStore
	ResolvePhotoStore
	UnsendMessageStore
	MarkConversationReadStore
	ConversationStateStore
	ChatsRetentionStore
	AdminCountsStore
	ExportStore
	// gen:store
}

// Announcer tells open apps what changed (the chats events of GET /v1/realtime, ENG-38); each
// goes to one member's connections, their other devices included, and transport/http maps the
// views to the wire frames. Best effort: a member without an open app gets the push instead.
type Announcer interface {
	// MessageAdded is CHA-13: a new message, the member's own sends included.
	MessageAdded(ctx context.Context, userID string, m MessageView)
	// MessageUnsent is CHA-92: the placeholder replaces the message by id.
	MessageUnsent(ctx context.Context, userID string, m MessageView)
	// TypingChanged is CHA-19: the other member's typing state.
	TypingChanged(ctx context.Context, userID string, t TypingChange)
	// ConversationRead is CHA-17: a read receipt, the member's own included.
	ConversationRead(ctx context.Context, userID string, r ReadReceipt)
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock     clock.Clock
	Log       *slog.Logger
	Events    events.Publisher
	Jobs      queue.Enqueuer
	Analytics observability.Analytics
	Cache     cache.Cache
	RateLimit ratelimit.Limiter
	Announce  Announcer

	Files   Files
	Blocks  Blocks
	Members Members
	Photos  Photos
	Gate    ConversationGate
}
