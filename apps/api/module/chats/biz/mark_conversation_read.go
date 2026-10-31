package biz

import (
	"context"
	"time"

	"api/module/chats/model"
)

// ReadReceipt is a member's read position (CHA-17).
type ReadReceipt struct {
	ConversationID    string
	UserID            string
	LastReadMessageID *string
	LastReadAt        *time.Time
}

func receiptOf(m model.Member) ReadReceipt {
	return ReadReceipt{ConversationID: m.ConversationID, UserID: m.UserID, LastReadMessageID: m.LastReadMessageID, LastReadAt: m.LastReadAt}
}

// MarkConversationReadStore is what a read receipt needs from storage.
type MarkConversationReadStore interface {
	ReaderStore
	// VisibleMessage reports a non-deleted message of the conversation that viewerID may see.
	VisibleMessage(ctx context.Context, conversationID, messageID, viewerID string) (bool, error)
	// AdvanceRead moves the member's read position to messageID if it is further; false otherwise.
	AdvanceRead(ctx context.Context, conversationID, userID, messageID string, at time.Time) (bool, error)
	// Member is one member row, or nil.
	Member(ctx context.Context, conversationID, userID string) (*model.Member, error)
}

// MarkConversationRead is CHA-17: moves the caller's read position forward only; both members'
// open apps get the receipt.
type MarkConversationRead struct {
	store  MarkConversationReadStore
	reader reader
	d      Deps
}

// NewMarkConversationRead returns the use case.
func NewMarkConversationRead(store MarkConversationReadStore, d Deps) *MarkConversationRead {
	return &MarkConversationRead{store: store, reader: newReader(store, d), d: d}
}

// Run moves the position to messageID (a message the caller sees, else NOT_FOUND).
func (u *MarkConversationRead) Run(ctx context.Context, userID, conversationID, messageID string) (ReadReceipt, error) {
	a, err := u.reader.access(ctx, userID, conversationID)
	if err != nil {
		return ReadReceipt{}, err
	}
	ok, err := u.store.VisibleMessage(ctx, conversationID, messageID, userID)
	if err != nil {
		return ReadReceipt{}, err
	}
	if !ok {
		return ReadReceipt{}, model.ErrNotFound
	}
	now := u.d.Clock.Now()
	moved, err := u.store.AdvanceRead(ctx, conversationID, userID, messageID, now)
	if err != nil {
		return ReadReceipt{}, err
	}
	member := a.Me
	if moved {
		member.LastReadMessageID, member.LastReadAt = &messageID, &now
	} else {
		current, err := u.store.Member(ctx, conversationID, userID)
		if err != nil {
			return ReadReceipt{}, err
		}
		if current == nil {
			return ReadReceipt{}, model.ErrNotFound
		}
		member = *current
	}
	receipt := receiptOf(member)
	if moved {
		for _, uid := range []string{userID, a.Other.UserID} {
			u.d.Announce.ConversationRead(ctx, uid, receipt)
		}
	}
	return receipt, nil
}
