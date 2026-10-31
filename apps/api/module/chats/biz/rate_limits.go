package biz

import (
	"context"
	"time"

	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/chats/model"
)

// window is one rate limit window of a key.
type window struct {
	key  string
	rule ratelimit.Rule
}

// consume refuses with RATE_LIMITED on the first window that is full. A limiter error fails open,
// so a cache outage never blocks chat.
func consume(ctx context.Context, d Deps, windows ...window) error {
	for _, w := range windows {
		res, err := d.RateLimit.Allow(ctx, w.key, w.rule)
		if err != nil {
			d.Log.WarnContext(ctx, "chats: rate limiter unavailable, failing open", "err", err)
			return nil
		}
		if !res.Allowed {
			return model.RateLimited(res.RetryAfter)
		}
	}
	return nil
}

// consumeMessage is CHA-30, CHA-31: one message from userID into conversationID.
func consumeMessage(ctx context.Context, d Deps, userID, conversationID string, kind enum.MessageKind) error {
	ws := []window{
		{"chats:rl:min:" + userID, ratelimit.Rule{Limit: model.MessagesPerMinute, Window: time.Minute}},
		{"chats:rl:conv:" + userID + ":" + conversationID, ratelimit.Rule{Limit: model.MessagesPerConversationMinute, Window: time.Minute}},
		{"chats:rl:day:" + userID, ratelimit.Rule{Limit: model.MessagesPerDay, Window: 24 * time.Hour}},
	}
	if kind == enum.MessageKindPhoto {
		ws = append(ws, window{"chats:rl:photo:" + userID, ratelimit.Rule{Limit: model.PhotosPerHour, Window: time.Hour}})
	}
	return consume(ctx, d, ws...)
}

// consumeConversation is CHA-126: one createConversation call of userID.
func consumeConversation(ctx context.Context, d Deps, userID string) error {
	return consume(ctx, d, window{"chats:rl:open:" + userID, ratelimit.Rule{Limit: model.ConversationsPerHour, Window: time.Hour}})
}
