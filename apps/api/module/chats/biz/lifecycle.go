package biz

import (
	"context"
	"time"

	"api/module/chats/model"
)

type lifecycleStore interface {
	// ConversationOfMatch returns the conversation of a match that userID is a member of.
	ConversationOfMatch(ctx context.Context, matchID, userID string) (model.Conversation, bool, error)
	// ActiveMatchMembers returns the two members of an active match that userID is in.
	ActiveMatchMembers(ctx context.Context, matchID, userID string) (low, high string, ok bool, err error)
	// OpenForMatch creates the match's conversation with its two members; idempotent.
	OpenForMatch(ctx context.Context, conversationID, matchID string, userIDs [2]string, now time.Time) (string, error)
	// CloseForMatch closes the open conversation of a match.
	CloseForMatch(ctx context.Context, matchID string, now time.Time) error
}

// openForMatch is CHA-1: the match's conversation with exactly its two members.
func (s *Service) openForMatch(ctx context.Context, matchID string, userIDs [2]string) (string, error) {
	return s.store.OpenForMatch(ctx, newID(), matchID, userIDs, s.clock.Now())
}

// ConversationForMatch is the open conversation of an active match userID is in, opened on
// demand (MAT-21 conversationId); nil when the match has ended or is foreign.
func (s *Service) ConversationForMatch(ctx context.Context, userID, matchID string) (*string, error) {
	c, ok, err := s.store.ConversationOfMatch(ctx, matchID, userID)
	if err != nil {
		return nil, err
	}
	if ok {
		if c.ClosedAt != nil {
			return nil, nil
		}
		return &c.ID, nil
	}
	low, high, ok, err := s.store.ActiveMatchMembers(ctx, matchID, userID)
	if err != nil || !ok {
		return nil, err
	}
	id, err := s.openForMatch(ctx, matchID, [2]string{low, high})
	if err != nil {
		return nil, err
	}
	return &id, nil
}

// OnMatchCreated is MAT-4 / CHA-1: matches.created commits with the match, so the conversation
// follows right after (idempotent: an open conversation is kept).
func (s *Service) OnMatchCreated(ctx context.Context, ev model.MatchCreatedEvent) error {
	if ev.MatchID == "" {
		return nil
	}
	_, err := s.openForMatch(ctx, ev.MatchID, [2]string{ev.UserLowID, ev.UserHighID})
	return err
}

// OnMatchUnmatched is CHA-24..26 and CHA-115: unmatch, block, deletion and ban all end the
// match; the conversation closes for both, then its active calls end.
func (s *Service) OnMatchUnmatched(ctx context.Context, ev model.MatchUnmatchedEvent) error {
	if ev.MatchID == "" {
		return nil
	}
	if err := s.store.CloseForMatch(ctx, ev.MatchID, s.clock.Now()); err != nil {
		return err
	}
	s.endCallsOfMatch(ctx, ev.MatchID)
	return nil
}
