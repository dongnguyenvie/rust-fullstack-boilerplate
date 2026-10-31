package biz

import (
	"context"
	"strconv"
	"time"

	"api/module/chats/model"
)

// TypingChange is the other member's typing state (CHA-19).
type TypingChange struct {
	ConversationID string
	UserID         string
	IsTyping       bool
}

// SetTyping is CHA-19: ephemeral, never stored in the database; it expires after 5 s without a
// refresh. Refreshes are throttled to one event per half TTL.
type SetTyping struct {
	reader reader
	d      Deps
}

// NewSetTyping returns the use case.
func NewSetTyping(store ReaderStore, d Deps) *SetTyping {
	return &SetTyping{reader: newReader(store, d), d: d}
}

func typingKey(conversationID, userID string) string {
	return "chats:typing:" + conversationID + ":" + userID
}

// Run records the state and tells the other member.
func (u *SetTyping) Run(ctx context.Context, userID, conversationID string, isTyping bool) error {
	a, err := u.reader.access(ctx, userID, conversationID)
	if err != nil {
		return err
	}
	key := typingKey(conversationID, userID)
	now := u.d.Clock.Now()
	if !isTyping {
		if err := u.d.Cache.Delete(ctx, key); err != nil {
			u.d.Log.WarnContext(ctx, "chats: typing state unavailable", "err", err)
		}
		u.d.Announce.TypingChanged(ctx, a.Other.UserID, TypingChange{ConversationID: conversationID, UserID: userID, IsTyping: false})
		return nil
	}
	// Throttle: the key holds when the last typing event went out; refreshes within half the TTL
	// only extend it, so the other member still gets one event before their 5 s expiry.
	last := int64(0)
	if raw, ok, err := u.d.Cache.Get(ctx, key); err == nil && ok {
		last, _ = strconv.ParseInt(string(raw), 10, 64)
	}
	sendNow := now.Sub(time.UnixMilli(last)) >= model.TypingTTL/2
	if sendNow {
		last = now.UnixMilli()
	}
	if err := u.d.Cache.Set(ctx, key, []byte(strconv.FormatInt(last, 10)), model.TypingTTL); err != nil {
		u.d.Log.WarnContext(ctx, "chats: typing state unavailable", "err", err)
	}
	if sendNow {
		u.d.Announce.TypingChanged(ctx, a.Other.UserID, TypingChange{ConversationID: conversationID, UserID: userID, IsTyping: true})
	}
	return nil
}
