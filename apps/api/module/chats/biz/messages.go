package biz

import (
	"context"
	"slices"

	"api/common/paging"
	"api/module/chats/model"
)

// MessageQuery selects a page of messages of a conversation visible to ViewerID.
type MessageQuery struct {
	ConversationID string
	ViewerID       string
	// Before pages back in history; After returns messages newer than it, oldest first.
	Before, After string
	Limit         int
}

// MessagesStore is what the message history needs from storage.
type MessagesStore interface {
	ReaderStore
	// ListMessages returns up to q.Limit messages (newest first, oldest first with After).
	ListMessages(ctx context.Context, q MessageQuery) ([]model.Message, error)
}

// Messages is CHA-23, CHA-15: newest first, 50 per page. before pages back in history; after
// returns the oldest page newer than a known id (reconnect catch-up), still newest first, with
// hasPreviousPage when more newer ones remain.
type Messages struct {
	store  MessagesStore
	reader reader
}

// NewMessages returns the use case.
func NewMessages(store MessagesStore, d Deps) *Messages {
	return &Messages{store: store, reader: newReader(store, d)}
}

// Run reads one page of the conversation.
func (u *Messages) Run(ctx context.Context, userID, conversationID string, first int, before, after string) (paging.Page[MessageView], error) {
	a, err := u.reader.access(ctx, userID, conversationID)
	if err != nil {
		return paging.Page[MessageView]{}, err
	}
	size := pageSize(first, model.MessagesPageSize)
	rows, err := u.store.ListMessages(ctx, MessageQuery{ConversationID: conversationID, ViewerID: userID, Before: before, After: after, Limit: size + 1})
	if err != nil {
		return paging.Page[MessageView]{}, err
	}
	more := len(rows) > size
	if more {
		rows = rows[:size]
	}
	if after != "" {
		slices.Reverse(rows)
	}
	data := make([]MessageView, len(rows))
	for i, m := range rows {
		data[i] = u.reader.message(ctx, m, userID, a.Other.LastReadMessageID)
	}
	info := paging.PageInfo{HasNextPage: after == "" && more, HasPreviousPage: after != "" && more}
	if len(data) > 0 {
		info.StartCursor, info.EndCursor = ptr(data[0].ID), ptr(data[len(data)-1].ID)
	}
	return paging.Page[MessageView]{Data: data, PageInfo: info}, nil
}
