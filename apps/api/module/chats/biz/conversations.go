package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/common/paging"
	"api/module/chats/model"
)

// ConversationRow is a conversation with its members.
type ConversationRow struct {
	Conversation model.Conversation
	Members      []model.Member
}

// UnreadRow is the unread messages from one sender in one conversation.
type UnreadRow struct {
	ConversationID string
	SenderID       string
	Unread         int
}

// ConversationCursor is the keyset of the conversation list.
type ConversationCursor struct {
	At time.Time `json:"at"`
	ID string    `json:"id"`
}

// MessageQuery selects a page of messages of a conversation visible to ViewerID.
type MessageQuery struct {
	ConversationID string
	ViewerID       string
	// Before pages back in history; After returns messages newer than it, oldest first.
	Before, After string
	Limit         int
}

type conversationsStore interface {
	// ListConversations returns open conversations of userID with a message, latest first.
	ListConversations(ctx context.Context, userID string, after *ConversationCursor, limit int) ([]ConversationRow, error)
	// UnmatchedAmong returns which of matchIDs have ended.
	UnmatchedAmong(ctx context.Context, matchIDs []string) (map[string]bool, error)
	// MessagesByID returns the non-deleted messages among ids.
	MessagesByID(ctx context.Context, ids []string) (map[string]model.Message, error)
	// UnreadRows is CHA-20 per open conversation and sender (reachable senders only);
	// conversationIDs nil means all of the member's.
	UnreadRows(ctx context.Context, userID string, conversationIDs []string) ([]UnreadRow, error)
	// ListMessages returns up to q.Limit messages (newest first, oldest first with After).
	ListMessages(ctx context.Context, q MessageQuery) ([]model.Message, error)
}

func pageSize(first, fallback int) int {
	if first <= 0 {
		first = fallback
	}
	return min(max(first, 1), model.PageSizeMax)
}

// Conversations is CHA-21..23: open conversations with at least one message, latest first.
func (s *Service) Conversations(ctx context.Context, userID string, first int, after string) (paging.Page[ChatConversation], error) {
	size := pageSize(first, model.ConversationsPageSize)
	var cur *ConversationCursor
	if after != "" {
		var c ConversationCursor
		if err := paging.Decode(after, &c); err != nil || c.At.IsZero() || !ids.Valid(c.ID) {
			return paging.Page[ChatConversation]{}, model.ErrNotFound
		}
		cur = &c
	}
	rows, err := s.store.ListConversations(ctx, userID, cur, size+1)
	if err != nil {
		return paging.Page[ChatConversation]{}, err
	}
	page, err := paging.Build(rows, paging.Input{First: size, After: after}, func(r ConversationRow) any {
		return ConversationCursor{At: *r.Conversation.LastMessageAt, ID: r.Conversation.ID}
	})
	if err != nil {
		return paging.Page[ChatConversation]{}, err
	}
	data, err := s.toConversations(ctx, userID, page.Data)
	if err != nil {
		return paging.Page[ChatConversation]{}, err
	}
	return paging.Page[ChatConversation]{Data: data, PageInfo: page.PageInfo}, nil
}

// Conversation is one conversation for the chat screen header.
func (s *Service) Conversation(ctx context.Context, userID, conversationID string) (ChatConversation, error) {
	if _, err := s.access(ctx, userID, conversationID); err != nil {
		return ChatConversation{}, err
	}
	c, members, ok, err := s.store.Conversation(ctx, conversationID)
	if err != nil {
		return ChatConversation{}, err
	}
	if !ok {
		return ChatConversation{}, model.ErrNotFound
	}
	out, err := s.toConversations(ctx, userID, []ConversationRow{{Conversation: c, Members: members}})
	if err != nil {
		return ChatConversation{}, err
	}
	if len(out) == 0 {
		return ChatConversation{}, model.ErrNotFound
	}
	return out[0], nil
}

// Messages is CHA-23, CHA-15: newest first, 50 per page. before pages back in history; after
// returns the oldest page newer than a known id (reconnect catch-up), still newest first, with
// hasPreviousPage when more newer ones remain.
func (s *Service) Messages(ctx context.Context, userID, conversationID string, first int, before, after string) (paging.Page[ChatMessage], error) {
	a, err := s.access(ctx, userID, conversationID)
	if err != nil {
		return paging.Page[ChatMessage]{}, err
	}
	size := pageSize(first, model.MessagesPageSize)
	rows, err := s.store.ListMessages(ctx, MessageQuery{ConversationID: conversationID, ViewerID: userID, Before: before, After: after, Limit: size + 1})
	if err != nil {
		return paging.Page[ChatMessage]{}, err
	}
	more := len(rows) > size
	if more {
		rows = rows[:size]
	}
	if after != "" {
		for i, j := 0, len(rows)-1; i < j; i, j = i+1, j-1 {
			rows[i], rows[j] = rows[j], rows[i]
		}
	}
	data := make([]ChatMessage, len(rows))
	for i, m := range rows {
		data[i] = s.toChatMessage(ctx, m, userID, a.Other.LastReadMessageID)
	}
	info := paging.PageInfo{HasNextPage: after == "" && more, HasPreviousPage: after != "" && more}
	if len(data) > 0 {
		info.StartCursor, info.EndCursor = ptr(data[0].ID), ptr(data[len(data)-1].ID)
	}
	return paging.Page[ChatMessage]{Data: data, PageInfo: info}, nil
}

// UnreadSummary is CHA-20: the tab badges.
func (s *Service) UnreadSummary(ctx context.Context, userID string) (ChatUnreadSummary, error) {
	rows, err := s.store.UnreadRows(ctx, userID, nil)
	if err != nil {
		return ChatUnreadSummary{}, err
	}
	rows, err = s.visibleUnread(ctx, userID, rows)
	if err != nil {
		return ChatUnreadSummary{}, err
	}
	out := ChatUnreadSummary{}
	seen := map[string]bool{}
	for _, r := range rows {
		out.Messages += r.Unread
		if !seen[r.ConversationID] {
			seen[r.ConversationID] = true
			out.Conversations++
		}
	}
	return out, nil
}

// MatchSummary is MAT-21: the conversation, last message and unread count of a match's
// conversation as userID sees them.
func (s *Service) MatchSummary(ctx context.Context, userID, matchID string) (ChatMatchSummary, error) {
	id, err := s.ConversationForMatch(ctx, userID, matchID)
	if err != nil || id == nil {
		return ChatMatchSummary{}, err
	}
	out := ChatMatchSummary{ConversationID: id}
	c, members, ok, err := s.store.Conversation(ctx, *id)
	if err != nil || !ok || c.LastMessageID == nil {
		return out, err
	}
	_, other, _ := pair(members, userID)
	last, err := s.store.MessagesByID(ctx, []string{*c.LastMessageID})
	if err != nil {
		return out, err
	}
	if m, ok := last[*c.LastMessageID]; ok {
		out.LastMessage = ptr(s.toChatMessage(ctx, m, userID, other.LastReadMessageID))
	}
	unread, err := s.store.UnreadRows(ctx, userID, []string{c.ID})
	if err != nil {
		return out, err
	}
	for _, r := range unread {
		out.UnreadCount += r.Unread
	}
	return out, nil
}

func (s *Service) toConversations(ctx context.Context, userID string, rows []ConversationRow) ([]ChatConversation, error) {
	if len(rows) == 0 {
		return []ChatConversation{}, nil
	}
	type pairRow struct {
		row       ConversationRow
		me, other model.Member
	}
	pairs := make([]pairRow, 0, len(rows))
	var otherIDs, lastIDs, matchIDs, convIDs []string
	for _, r := range rows {
		me, other, ok := pair(r.Members, userID)
		if !ok {
			continue
		}
		pairs = append(pairs, pairRow{row: r, me: me, other: other})
		otherIDs = append(otherIDs, other.UserID)
		matchIDs = append(matchIDs, r.Conversation.MatchID)
		convIDs = append(convIDs, r.Conversation.ID)
		if r.Conversation.LastMessageID != nil {
			lastIDs = append(lastIDs, *r.Conversation.LastMessageID)
		}
	}
	ended, err := s.store.UnmatchedAmong(ctx, matchIDs)
	if err != nil {
		return nil, err
	}
	blocked, err := s.blocks.BlockedAmong(ctx, userID, otherIDs)
	if err != nil {
		return nil, err
	}
	open, err := s.store.OpenUsers(ctx, otherIDs)
	if err != nil {
		return nil, err
	}
	profiles, err := s.profiles.PublicProfiles(ctx, userID, otherIDs)
	if err != nil {
		return nil, err
	}
	lasts, err := s.store.MessagesByID(ctx, lastIDs)
	if err != nil {
		return nil, err
	}
	unread, err := s.store.UnreadRows(ctx, userID, convIDs)
	if err != nil {
		return nil, err
	}
	unreadBy := map[string]int{}
	for _, u := range unread {
		unreadBy[u.ConversationID] += u.Unread
	}

	out := make([]ChatConversation, 0, len(pairs))
	for _, p := range pairs {
		c := p.row.Conversation
		if ended[c.MatchID] || !open[p.other.UserID] || blocked[p.other.UserID] {
			continue
		}
		conv := ChatConversation{
			ID: c.ID, MatchID: c.MatchID, OtherUserID: p.other.UserID,
			LastMessageAt: c.LastMessageAt, UnreadCount: unreadBy[c.ID], OtherLastReadMessageID: p.other.LastReadMessageID,
			VideoCalls: videoCallSettings(p.me, p.other), CreatedAt: c.CreatedAt,
		}
		if card, ok := profiles[p.other.UserID]; ok {
			conv.Other = &card
		}
		if c.LastMessageID != nil {
			if m, ok := lasts[*c.LastMessageID]; ok {
				conv.LastMessage = ptr(s.toChatMessage(ctx, m, userID, p.other.LastReadMessageID))
			}
		}
		out = append(out, conv)
	}
	return out, nil
}

func (s *Service) visibleUnread(ctx context.Context, userID string, rows []UnreadRow) ([]UnreadRow, error) {
	if len(rows) == 0 {
		return rows, nil
	}
	senders := make([]string, len(rows))
	for i, r := range rows {
		senders[i] = r.SenderID
	}
	blocked, err := s.blocks.BlockedAmong(ctx, userID, senders)
	if err != nil {
		return nil, err
	}
	out := rows[:0:0]
	for _, r := range rows {
		if !blocked[r.SenderID] {
			out = append(out, r)
		}
	}
	return out, nil
}
