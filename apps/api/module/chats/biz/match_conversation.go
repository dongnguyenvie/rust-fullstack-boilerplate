package biz

import (
	"context"

	"api/module/chats/model"
)

// MatchSummary is the conversation part of a match row (MAT-21).
type MatchSummary struct {
	// ConversationID is nil once the match has ended.
	ConversationID *string
	// LastMessage is nil for a new match with no message yet (MAT-20).
	LastMessage *MessageView
	UnreadCount int
}

// MatchConversationStore is what the conversation part of a match row needs from storage.
type MatchConversationStore interface {
	ReaderStore
	OpenConversationStore
	// ConversationOfMatch is the conversation of a match that userID is a member of, or nil.
	ConversationOfMatch(ctx context.Context, matchID, userID string) (*model.Conversation, error)
}

// MatchConversation is MAT-21: the conversation, last message and unread count of a match's
// conversation as the member sees them; the conversation is opened on demand for an active match.
type MatchConversation struct {
	store  MatchConversationStore
	reader reader
	d      Deps
}

// NewMatchConversation returns the use case.
func NewMatchConversation(store MatchConversationStore, d Deps) *MatchConversation {
	return &MatchConversation{store: store, reader: newReader(store, d), d: d}
}

// Run reads the summary; all zero when the match has ended or is not the member's.
func (u *MatchConversation) Run(ctx context.Context, userID, matchID string) (MatchSummary, error) {
	id, err := u.conversationFor(ctx, userID, matchID)
	if err != nil || id == nil {
		return MatchSummary{}, err
	}
	out := MatchSummary{ConversationID: id}
	row, err := u.store.Conversation(ctx, *id)
	if err != nil || row == nil || row.Conversation.LastMessageID == nil {
		return out, err
	}
	c := row.Conversation
	_, other, _ := pair(row.Members, userID)
	last, err := u.store.MessagesByID(ctx, []string{*c.LastMessageID})
	if err != nil {
		return out, err
	}
	if m, ok := last[*c.LastMessageID]; ok {
		out.LastMessage = ptr(u.reader.message(ctx, m, userID, other.LastReadMessageID))
	}
	unread, err := u.reader.unread(ctx, userID, []string{c.ID})
	if err != nil {
		return out, err
	}
	for _, r := range unread {
		out.UnreadCount += r.Unread
	}
	return out, nil
}

// conversationFor is the open conversation of an active match userID is in, opened on demand;
// nil when the match has ended or is foreign.
func (u *MatchConversation) conversationFor(ctx context.Context, userID, matchID string) (*string, error) {
	c, err := u.store.ConversationOfMatch(ctx, matchID, userID)
	if err != nil {
		return nil, err
	}
	if c != nil {
		if c.ClosedAt != nil {
			return nil, nil
		}
		return &c.ID, nil
	}
	match, active, err := activeMatch(ctx, u.d, matchID)
	if err != nil || !active || !match.has(userID) {
		return nil, err
	}
	id, ok, err := openForMatch(ctx, u.store, u.d, matchID)
	if err != nil || !ok {
		return nil, err
	}
	return &id, nil
}
