package biz

import (
	"context"
	"slices"

	"api/module/chats/model"
	usersport "api/module/users/port"
)

// Blocks tells which of others are in a blocked pair with userID, in either direction (safety
// module).
type Blocks interface {
	BlockedAmong(ctx context.Context, userID string, others []string) (map[string]bool, error)
}

// Members reads member accounts (users module): status (CHA-28), first name, locale, demo flag.
type Members interface {
	ChatMembers(ctx context.Context, ids []string) (map[string]usersport.ChatMember, error)
}

// ChatsMatch is what chats reads of a match: its pair and whether it is still active.
// TODO(BP-1.5): conversations open through the ConversationGate, the matches module is gone.
type ChatsMatch struct {
	ID         string
	UserLowID  string
	UserHighID string
	Active     bool
}

// Matches reads matches: a conversation is reachable only while its match is
// active (CHA-24..29).
type Matches interface {
	// MatchesByID are the matches among ids, active or ended; an unknown id is missing.
	MatchesByID(ctx context.Context, ids []string) (map[string]ChatsMatch, error)
	// PairMatch is the id of the pair's match, active or ended, "" when there is none.
	PairMatch(ctx context.Context, a, b string) (string, error)
}

// ConversationRow is a conversation with its members.
type ConversationRow struct {
	Conversation model.Conversation
	Members      []model.Member
}

// ReaderStore is what the shared reader needs from storage.
type ReaderStore interface {
	// Conversation is a conversation and its members, or nil.
	Conversation(ctx context.Context, id string) (*ConversationRow, error)
	// MessagesByID are the non-deleted messages among ids.
	MessagesByID(ctx context.Context, ids []string) (map[string]model.Message, error)
	// UnreadRows is CHA-20 per open conversation and sender; conversationIDs nil means all of
	// the member's.
	UnreadRows(ctx context.Context, userID string, conversationIDs []string) ([]UnreadRow, error)
}

// UnreadRow is the unread messages from one sender in one conversation.
type UnreadRow struct {
	ConversationID string
	SenderID       string
	Unread         int
}

// Access is a reachable conversation as one member sees it.
type Access struct {
	ConversationID string
	MatchID        string
	Me             model.Member
	Other          model.Member
	LastMessageID  *string
}

// reader is shared by the use cases (ENG-481): reachability (CHA-29), the views of messages and
// conversations, the unread rows and the message announcements.
type reader struct {
	store ReaderStore
	d     Deps
}

func newReader(store ReaderStore, d Deps) reader { return reader{store: store, d: d} }

// pair splits the members of a conversation into the viewer and the other member.
func pair(members []model.Member, userID string) (me, other model.Member, ok bool) {
	var foundMe, foundOther bool
	for _, m := range members {
		if m.UserID == userID {
			me, foundMe = m, true
		} else {
			other, foundOther = m, true
		}
	}
	return me, other, foundMe && foundOther
}

// access is CHA-29: the caller is a member of an open conversation, its match is active, both
// members are reachable and the pair is not blocked. Every refusal is NOT_FOUND, whatever the
// cause.
func (r reader) access(ctx context.Context, userID, conversationID string) (Access, error) {
	row, err := r.store.Conversation(ctx, conversationID)
	if err != nil {
		return Access{}, err
	}
	if row == nil || row.Conversation.ClosedAt != nil {
		return Access{}, model.ErrNotFound
	}
	me, other, paired := pair(row.Members, userID)
	if !paired {
		return Access{}, model.ErrNotFound
	}
	c := row.Conversation
	matches, err := r.d.Matches.MatchesByID(ctx, []string{c.MatchID})
	if err != nil {
		return Access{}, err
	}
	open, err := r.open(ctx, []string{userID, other.UserID})
	if err != nil {
		return Access{}, err
	}
	blocked, err := r.d.Blocks.BlockedAmong(ctx, userID, []string{other.UserID})
	if err != nil {
		return Access{}, err
	}
	match, exists := matches[c.MatchID]
	if !exists || !match.Active || !open[userID] || !open[other.UserID] || blocked[other.UserID] {
		return Access{}, model.ErrNotFound
	}
	return Access{ConversationID: c.ID, MatchID: c.MatchID, Me: me, Other: other, LastMessageID: c.LastMessageID}, nil
}

// canAccess is access without the error, for realtime and calls.
func (r reader) canAccess(ctx context.Context, userID, conversationID string) bool {
	_, err := r.access(ctx, userID, conversationID)
	return err == nil
}

// open is CHA-28: which of userIDs have a status that keeps their chats.
func (r reader) open(ctx context.Context, userIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(userIDs) == 0 {
		return out, nil
	}
	members, err := r.d.Members.ChatMembers(ctx, userIDs)
	for id, m := range members {
		if slices.Contains(model.OpenStatuses, m.Status) {
			out[id] = true
		}
	}
	return out, err
}

// unread is CHA-20 per conversation and sender, from reachable (open) senders only.
func (r reader) unread(ctx context.Context, userID string, conversationIDs []string) ([]UnreadRow, error) {
	if conversationIDs != nil && len(conversationIDs) == 0 {
		return nil, nil
	}
	rows, err := r.store.UnreadRows(ctx, userID, conversationIDs)
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	senders := make([]string, len(rows))
	for i, row := range rows {
		senders[i] = row.SenderID
	}
	open, err := r.open(ctx, senders)
	if err != nil {
		return nil, err
	}
	out := rows[:0:0]
	for _, row := range rows {
		if open[row.SenderID] {
			out = append(out, row)
		}
	}
	return out, nil
}

// announce sends a message to each member as that member sees it, after checking on delivery that
// the member still reaches the conversation (CHA-29); unsent is CHA-92, else CHA-13.
func (r reader) announce(ctx context.Context, m model.Message, userIDs []string, unsent bool) {
	for _, uid := range userIDs {
		a, err := r.access(ctx, uid, m.ConversationID)
		if err != nil {
			continue
		}
		v := r.message(ctx, m, uid, a.Other.LastReadMessageID)
		if unsent {
			r.d.Announce.MessageUnsent(ctx, uid, v)
		} else {
			r.d.Announce.MessageAdded(ctx, uid, v)
		}
	}
}

// pageSize is the page size asked for, the fallback by default, at most model.PageSizeMax.
func pageSize(first, fallback int) int {
	if first <= 0 {
		first = fallback
	}
	return min(max(first, 1), model.PageSizeMax)
}

func ptr[T any](v T) *T { return &v }
