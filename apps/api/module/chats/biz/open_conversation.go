package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/module/chats/model"
)

// OpenConversationStore is what opening a conversation needs from storage.
type OpenConversationStore interface {
	ReaderStore
	// OpenForPair creates the pair's conversation with its two members and returns its id;
	// idempotent: an existing conversation of the pair is kept and its id returned.
	OpenForPair(ctx context.Context, conversationID, lowID, highID string, now time.Time) (string, error)
}

// OpenConversation is P4.1 (POST /v1/conversations): the one conversation of the caller and
// another member, opened when the ConversationGate allows the pair, or returned when it exists.
type OpenConversation struct {
	store  OpenConversationStore
	reader reader
	d      Deps
}

// NewOpenConversation returns the use case.
func NewOpenConversation(store OpenConversationStore, d Deps) *OpenConversation {
	return &OpenConversation{store: store, reader: newReader(store, d), d: d}
}

// Run opens or returns the conversation of userID and otherUserID as userID sees it. Oneself, an
// unknown or unreachable member is NOT_FOUND (P3.4); a pair the gate refuses is CHAT_NOT_ALLOWED.
func (u *OpenConversation) Run(ctx context.Context, userID, otherUserID string) (ConversationView, error) {
	if userID == otherUserID {
		return ConversationView{}, model.ErrNotFound
	}
	open, err := u.reader.open(ctx, []string{userID, otherUserID})
	if err != nil {
		return ConversationView{}, err
	}
	blocked, err := u.d.Blocks.BlockedAmong(ctx, userID, []string{otherUserID})
	if err != nil {
		return ConversationView{}, err
	}
	if !open[userID] || !open[otherUserID] || blocked[otherUserID] {
		return ConversationView{}, model.ErrNotFound
	}
	allowed, err := u.d.Gate.CanMessage(ctx, userID, otherUserID)
	if err != nil {
		return ConversationView{}, err
	}
	if !allowed {
		return ConversationView{}, model.ErrNotAllowed
	}
	low, high := orderedPair(userID, otherUserID)
	id, err := u.store.OpenForPair(ctx, ids.New(), low, high, u.d.Clock.Now())
	if err != nil {
		return ConversationView{}, err
	}
	row, err := u.store.Conversation(ctx, id)
	if err != nil {
		return ConversationView{}, err
	}
	if row == nil || row.Conversation.ClosedAt != nil {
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

// orderedPair is the lower and the higher of two member ids, the key of a conversation.
func orderedPair(a, b string) (low, high string) {
	if a < b {
		return a, b
	}
	return b, a
}
