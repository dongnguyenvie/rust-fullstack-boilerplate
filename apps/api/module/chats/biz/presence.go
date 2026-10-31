package biz

import (
	"context"
	"strconv"
	"time"

	"api/module/chats/model"
)

type presenceStore interface {
	// VisibleMessage reports a non-deleted message of the conversation that viewerID may see.
	VisibleMessage(ctx context.Context, conversationID, messageID, viewerID string) (bool, error)
	// AdvanceRead moves the member's read position to messageID if it is further; false otherwise.
	AdvanceRead(ctx context.Context, conversationID, userID, messageID string, at time.Time) (bool, error)
	// Member returns one member row.
	Member(ctx context.Context, conversationID, userID string) (model.Member, error)
}

func typingKey(conversationID, userID string) string {
	return "chats:typing:" + conversationID + ":" + userID
}

func viewingKey(userID, conversationID string) string {
	return "chats:viewing:" + userID + ":" + conversationID
}

// MarkRead is CHA-17: moves the caller's read position forward only.
func (s *Service) MarkRead(ctx context.Context, userID, conversationID, messageID string) (ChatReadReceipt, error) {
	a, err := s.access(ctx, userID, conversationID)
	if err != nil {
		return ChatReadReceipt{}, err
	}
	ok, err := s.store.VisibleMessage(ctx, conversationID, messageID, userID)
	if err != nil {
		return ChatReadReceipt{}, err
	}
	if !ok {
		return ChatReadReceipt{}, model.ErrNotFound
	}
	now := s.clock.Now()
	moved, err := s.store.AdvanceRead(ctx, conversationID, userID, messageID, now)
	if err != nil {
		return ChatReadReceipt{}, err
	}
	member := a.Me
	if moved {
		member.LastReadMessageID, member.LastReadAt = &messageID, &now
	} else if member, err = s.store.Member(ctx, conversationID, userID); err != nil {
		return ChatReadReceipt{}, err
	}
	receipt := toReceipt(member)
	if moved {
		for _, uid := range []string{userID, a.Other.UserID} {
			s.send(ctx, uid, model.EventConversationRead, ChatReadData{Receipt: receipt})
		}
	}
	return receipt, nil
}

// SetTyping is CHA-19: ephemeral, never stored in the database; it expires after 5 s without a
// refresh.
func (s *Service) SetTyping(ctx context.Context, userID, conversationID string, isTyping bool) error {
	a, err := s.access(ctx, userID, conversationID)
	if err != nil {
		return err
	}
	key := typingKey(conversationID, userID)
	now := s.clock.Now()
	if !isTyping {
		if err := s.cache.Delete(ctx, key); err != nil {
			s.log.WarnContext(ctx, "chats: typing state unavailable", "err", err)
		}
		s.send(ctx, a.Other.UserID, model.EventTypingChanged, ChatTypingData{ConversationID: conversationID, UserID: userID, IsTyping: false})
		return nil
	}
	// Throttle: the key holds when the last typing event went out; refreshes within half the TTL
	// only extend it, so the other member still gets one event before their 5 s expiry.
	last := int64(0)
	if raw, ok, err := s.cache.Get(ctx, key); err == nil && ok {
		last, _ = strconv.ParseInt(string(raw), 10, 64)
	}
	sendNow := now.Sub(time.UnixMilli(last)) >= model.TypingTTL/2
	if sendNow {
		last = now.UnixMilli()
	}
	if err := s.cache.Set(ctx, key, []byte(strconv.FormatInt(last, 10)), model.TypingTTL); err != nil {
		s.log.WarnContext(ctx, "chats: typing state unavailable", "err", err)
	}
	if sendNow {
		s.send(ctx, a.Other.UserID, model.EventTypingChanged, ChatTypingData{ConversationID: conversationID, UserID: userID, IsTyping: true})
	}
	return nil
}

// SetViewing is NTF-2 / CHA-16: while the member has the conversation open, the client refreshes
// this every 30 s (the marker lives 60 s) and clears it on leaving; notifications then skip the
// push. It replaces the presence the typingChanged subscription kept.
func (s *Service) SetViewing(ctx context.Context, userID, conversationID string, viewing bool) error {
	if viewing {
		if _, err := s.access(ctx, userID, conversationID); err != nil {
			return err
		}
		if err := s.cache.Set(ctx, viewingKey(userID, conversationID), []byte("1"), model.ViewingTTL); err != nil {
			s.log.WarnContext(ctx, "chats: viewing presence unavailable", "err", err)
		}
		return nil
	}
	if err := s.cache.Delete(ctx, viewingKey(userID, conversationID)); err != nil {
		s.log.WarnContext(ctx, "chats: viewing presence unavailable", "err", err)
	}
	return nil
}

// IsViewing is NTF-2: whether userID has the conversation open right now.
func (s *Service) IsViewing(ctx context.Context, userID, conversationID string) bool {
	_, ok, err := s.cache.Get(ctx, viewingKey(userID, conversationID))
	return err == nil && ok
}
