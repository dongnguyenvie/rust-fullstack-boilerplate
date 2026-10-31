package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/common/paging"
	"api/module/chats/model"
)

// ConversationCursor is the keyset of the conversation list (JSON in the cursor, not a wire
// schema).
type ConversationCursor struct {
	At time.Time
	ID string
}

// ConversationsStore is what the conversation list needs from storage.
type ConversationsStore interface {
	ReaderStore
	// ListConversations returns open conversations of userID with a message, latest first.
	ListConversations(ctx context.Context, userID string, after *ConversationCursor, limit int) ([]ConversationRow, error)
}

// Conversations is CHA-21..23: open conversations with at least one message, latest first.
type Conversations struct {
	store  ConversationsStore
	reader reader
}

// NewConversations returns the use case.
func NewConversations(store ConversationsStore, d Deps) *Conversations {
	return &Conversations{store: store, reader: newReader(store, d)}
}

// Run reads one page; a malformed cursor is NOT_FOUND.
func (u *Conversations) Run(ctx context.Context, userID string, first int, after string) (paging.Page[ConversationView], error) {
	size := pageSize(first, model.ConversationsPageSize)
	var cur *ConversationCursor
	if after != "" {
		var c ConversationCursor
		if err := paging.Decode(after, &c); err != nil || c.At.IsZero() || !ids.Valid(c.ID) {
			return paging.Page[ConversationView]{}, model.ErrNotFound
		}
		cur = &c
	}
	rows, err := u.store.ListConversations(ctx, userID, cur, size+1)
	if err != nil {
		return paging.Page[ConversationView]{}, err
	}
	page, err := paging.Build(rows, paging.Input{First: size, After: after}, func(r ConversationRow) any {
		return ConversationCursor{At: *r.Conversation.LastMessageAt, ID: r.Conversation.ID}
	})
	if err != nil {
		return paging.Page[ConversationView]{}, err
	}
	data, err := u.reader.conversations(ctx, userID, page.Data)
	if err != nil {
		return paging.Page[ConversationView]{}, err
	}
	return paging.Page[ConversationView]{Data: data, PageInfo: page.PageInfo}, nil
}
