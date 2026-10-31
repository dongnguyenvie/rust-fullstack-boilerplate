package biz

import (
	"context"

	"api/module/chats/model"
)

// ConversationStore is what the chat header needs from storage.
type ConversationStore interface {
	ReaderStore
}

// Conversation is one open conversation for the chat screen header; NOT_FOUND when closed,
// foreign or blocked (CHA-29).
type Conversation struct {
	store  ConversationStore
	reader reader
}

// NewConversation returns the use case.
func NewConversation(store ConversationStore, d Deps) *Conversation {
	return &Conversation{store: store, reader: newReader(store, d)}
}

// Run reads the conversation as userID sees it.
func (u *Conversation) Run(ctx context.Context, userID, conversationID string) (ConversationView, error) {
	if _, err := u.reader.access(ctx, userID, conversationID); err != nil {
		return ConversationView{}, err
	}
	row, err := u.store.Conversation(ctx, conversationID)
	if err != nil {
		return ConversationView{}, err
	}
	if row == nil {
		return ConversationView{}, model.ErrNotFound
	}
	out, err := u.reader.conversations(ctx, userID, []ConversationRow{*row})
	if err != nil {
		return ConversationView{}, err
	}
	if len(out) == 0 {
		return ConversationView{}, model.ErrNotFound
	}
	return out[0], nil
}
