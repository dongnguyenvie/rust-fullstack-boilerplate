package biz

import (
	"context"

	"api/module/chats/model"
)

// ConversationStateStore is what the conversation reads of other modules need from storage.
type ConversationStateStore interface {
	ReaderStore
	// ConversationIDOfPair is the id of the pair's conversation, open or closed, "" when there is
	// none.
	ConversationIDOfPair(ctx context.Context, lowID, highID string) (string, error)
	// LastMessages is the last limit messages of the conversation, oldest first, deleted and
	// unsent ones included.
	LastMessages(ctx context.Context, conversationID string, limit int) ([]model.Message, error)
}

// ConversationState is what other modules read of a conversation (the port): its members and
// state for the push gate (NTF-1), and for a report's evidence the conversation of a pair and its
// last messages (SAF-34).
type ConversationState struct {
	store ConversationStateStore
	d     Deps
}

// NewConversationState returns the reads.
func NewConversationState(store ConversationStateStore, d Deps) *ConversationState {
	return &ConversationState{store: store, d: d}
}

// Find is a conversation with its members, or nil.
func (u *ConversationState) Find(ctx context.Context, conversationID string) (*ConversationRow, error) {
	return u.store.Conversation(ctx, conversationID)
}

// OfPair is the conversation of the pair, open or closed, "" when there is none.
func (u *ConversationState) OfPair(ctx context.Context, a, b string) (string, error) {
	low, high := orderedPair(a, b)
	return u.store.ConversationIDOfPair(ctx, low, high)
}

// LastMessages is the last limit messages of the conversation, oldest first.
func (u *ConversationState) LastMessages(ctx context.Context, conversationID string, limit int) ([]model.Message, error) {
	return u.store.LastMessages(ctx, conversationID, limit)
}
