package biz

import (
	"context"
	"crypto/sha1" //nolint:gosec // a digest of the text for a cache key, not a security use
	"encoding/hex"
	"encoding/json"
	"strings"
	"time"

	"api/module/chats/model"
)

// spamSeen is the conversations a text went to, with when (unix ms).
type spamSeen map[string]int64

// checkSpam is CHA-32: the same text to SpamConversations different conversations within
// SpamWindow flags the member (once, on reaching it) and the next conversation is refused. The
// cache being down fails open.
func checkSpam(ctx context.Context, d Deps, userID, conversationID, text string) error {
	sum := sha1.Sum([]byte(strings.ToLower(text))) //nolint:gosec // cache key digest
	key := "chats:spam:" + userID + ":" + hex.EncodeToString(sum[:])
	now := d.Clock.Now()
	var seen spamSeen
	raw, ok, err := d.Cache.Get(ctx, key)
	if err != nil {
		d.Log.WarnContext(ctx, "chats: spam check unavailable, failing open", "err", err)
		return nil
	}
	if ok {
		_ = json.Unmarshal(raw, &seen)
	}
	if seen == nil {
		seen = spamSeen{}
	}
	cutoff := now.Add(-model.SpamWindow).UnixMilli()
	for id, at := range seen {
		if at < cutoff {
			delete(seen, id)
		}
	}
	if _, known := seen[conversationID]; !known && len(seen) >= model.SpamConversations {
		return model.RateLimited(model.SpamWindow - now.Sub(time.UnixMilli(oldest(seen))))
	}
	seen[conversationID] = now.UnixMilli()
	if raw, err := json.Marshal(seen); err == nil {
		if err := d.Cache.Set(ctx, key, raw, model.SpamWindow); err != nil {
			d.Log.WarnContext(ctx, "chats: spam check write failed", "err", err)
		}
	}
	if len(seen) == model.SpamConversations {
		return d.Events.Publish(ctx, model.TopicSpamSuspected, model.SpamSuspectedEvent{UserID: userID, ConversationID: conversationID})
	}
	return nil
}

func oldest(seen spamSeen) int64 {
	var o int64
	for _, at := range seen {
		if o == 0 || at < o {
			o = at
		}
	}
	return o
}
