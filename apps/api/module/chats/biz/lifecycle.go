package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/component/pubsub"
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

// onMatchCreated is MAT-4 / CHA-1: matches publishes matches.created after its commit, so the
// conversation follows right after.
func (s *Service) onMatchCreated(ctx context.Context, ev model.MatchCreatedEvent) {
	if _, err := s.openForMatch(ctx, ev.MatchID, [2]string{ev.UserLowID, ev.UserHighID}); err != nil {
		s.log.ErrorContext(ctx, "chats: opening the conversation failed", "match", ev.MatchID, "err", err)
	}
}

// onMatchUnmatched is CHA-24..26 and CHA-115: unmatch, block, deletion and ban all end the
// match; the conversation closes for both, then its active calls end.
func (s *Service) onMatchUnmatched(ctx context.Context, ev model.MatchUnmatchedEvent) {
	if err := s.store.CloseForMatch(ctx, ev.MatchID, s.clock.Now()); err != nil {
		s.log.ErrorContext(ctx, "chats: closing the conversation failed", "match", ev.MatchID, "err", err)
	}
	s.endCallsOfMatch(ctx, ev.MatchID)
}

// Listen subscribes to the match events.
func (s *Service) Listen(ctx context.Context) error {
	handlers := map[string]func(context.Context, []byte){
		model.TopicMatchCreated:   on(s, s.onMatchCreated),
		model.TopicMatchUnmatched: on(s, s.onMatchUnmatched),
	}
	for topic, h := range handlers {
		sub, err := s.pubsub.Subscribe(ctx, topic)
		if err != nil {
			return fmt.Errorf("subscribe %s: %w", topic, err)
		}
		go func(sub pubsub.Subscription, h func(context.Context, []byte)) {
			for m := range sub.C() {
				h(ctx, m.Payload)
			}
		}(sub, h)
	}
	return nil
}

// on decodes a payload into T for a typed handler; a malformed payload is logged and dropped.
func on[T any](s *Service, h func(context.Context, T)) func(context.Context, []byte) {
	return func(ctx context.Context, raw []byte) {
		var ev T
		if err := json.Unmarshal(raw, &ev); err != nil {
			s.log.WarnContext(ctx, "chats: bad event payload", "err", err)
			return
		}
		h(ctx, ev)
	}
}
