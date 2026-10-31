package biz

import (
	"context"

	"api/module/chats/model"
)

type accessStore interface {
	// Conversation returns a conversation and its members.
	Conversation(ctx context.Context, id string) (model.Conversation, []model.Member, bool, error)
	// MatchUnmatched reports whether the match exists and whether it has ended.
	MatchUnmatched(ctx context.Context, matchID string) (exists, unmatched bool, err error)
	// OpenUsers returns which of userIDs have an open status (CHA-28).
	OpenUsers(ctx context.Context, userIDs []string) (map[string]bool, error)
}

// Access is a reachable conversation as one member sees it.
type Access struct {
	ConversationID string
	MatchID        string
	Me             model.Member
	Other          model.Member
	LastMessageID  *string
}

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

// access is CHA-29: the caller is a member of an open conversation, both members are reachable
// and the pair is not blocked. Every refusal is NOT_FOUND, whatever the cause.
func (s *Service) access(ctx context.Context, userID, conversationID string) (Access, error) {
	c, members, ok, err := s.store.Conversation(ctx, conversationID)
	if err != nil {
		return Access{}, err
	}
	me, other, paired := pair(members, userID)
	if !ok || c.ClosedAt != nil || !paired {
		return Access{}, model.ErrNotFound
	}
	exists, unmatched, err := s.store.MatchUnmatched(ctx, c.MatchID)
	if err != nil {
		return Access{}, err
	}
	open, err := s.store.OpenUsers(ctx, []string{userID, other.UserID})
	if err != nil {
		return Access{}, err
	}
	blocked, err := s.blocks.BlockedAmong(ctx, userID, []string{other.UserID})
	if err != nil {
		return Access{}, err
	}
	if !exists || unmatched || !open[userID] || !open[other.UserID] || blocked[other.UserID] {
		return Access{}, model.ErrNotFound
	}
	return Access{ConversationID: c.ID, MatchID: c.MatchID, Me: me, Other: other, LastMessageID: c.LastMessageID}, nil
}

// canAccess is access without the error, for realtime and calls.
func (s *Service) canAccess(ctx context.Context, userID, conversationID string) bool {
	_, err := s.access(ctx, userID, conversationID)
	return err == nil
}
