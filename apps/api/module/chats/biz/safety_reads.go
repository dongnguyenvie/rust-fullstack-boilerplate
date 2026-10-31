package biz

import (
	"context"
	"slices"

	"api/module/chats/model"
)

// SafetyReads are the conversation reads of a safety report's evidence (SAF-34): whether both
// members belong to a conversation, the conversation of a pair and its last messages.
type SafetyReads struct{ state *ConversationState }

// NewSafetyReads returns the reads.
func NewSafetyReads(store ConversationStateStore, d Deps) *SafetyReads {
	return &SafetyReads{state: NewConversationState(store, d)}
}

// Shared reports a conversation both members belong to.
func (u *SafetyReads) Shared(ctx context.Context, conversationID, a, b string) (bool, error) {
	row, err := u.state.Find(ctx, conversationID)
	if err != nil || row == nil {
		return false, err
	}
	member := func(id string) bool {
		return slices.ContainsFunc(row.Members, func(m model.Member) bool { return m.UserID == id })
	}
	return member(a) && member(b), nil
}

// OfPair is the conversation of the pair's match, active or ended, "" when there is none.
func (u *SafetyReads) OfPair(ctx context.Context, a, b string) (string, error) {
	return u.state.OfPair(ctx, a, b)
}

// Last is the last limit messages of the conversation, oldest first, deleted and unsent ones
// included; exists false when the conversation itself is gone.
func (u *SafetyReads) Last(ctx context.Context, conversationID string, limit int) ([]model.Message, bool, error) {
	row, err := u.state.Find(ctx, conversationID)
	if err != nil {
		return nil, false, err
	}
	msgs, err := u.state.LastMessages(ctx, conversationID, limit)
	return msgs, row != nil, err
}
