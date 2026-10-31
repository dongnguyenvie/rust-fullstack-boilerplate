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

// consumeMessage is CHA-30, CHA-31, CHA-84: one message from userID into conversationID.
func consumeMessage(ctx context.Context, d Deps, userID, conversationID string, kind enum.MessageKind) error {
	ws := []window{
		{"chats:rl:min:" + userID, ratelimit.Rule{Limit: model.MessagesPerMinute, Window: time.Minute}},
		{"chats:rl:conv:" + userID + ":" + conversationID, ratelimit.Rule{Limit: model.MessagesPerConversationMinute, Window: time.Minute}},
		{"chats:rl:day:" + userID, ratelimit.Rule{Limit: model.MessagesPerDay, Window: 24 * time.Hour}},
	}
	switch kind {
	case enum.MessageKindPhoto:
		ws = append(ws, window{"chats:rl:photo:" + userID, ratelimit.Rule{Limit: model.PhotosPerHour, Window: time.Hour}})
	case enum.MessageKindVoice:
		ws = append(ws, window{"chats:rl:voice:" + userID, ratelimit.Rule{Limit: model.VoicePerHour, Window: time.Hour}})
	}
	return consume(ctx, d, ws...)
}

// consumeGifSearch is CHA-72: GIF searches per member per minute.
func consumeGifSearch(ctx context.Context, d Deps, userID string) error {
	return consume(ctx, d, window{"chats:rl:gif:" + userID, ratelimit.Rule{Limit: model.GifSearchesPerMinute, Window: time.Minute}})
}

// consumeCallStart is CHA-109: call starts per member and per conversation per hour.
func consumeCallStart(ctx context.Context, d Deps, userID, conversationID string) error {
	return consume(ctx, d,
		window{"chats:rl:call:" + userID, ratelimit.Rule{Limit: model.CallStartsPerHour, Window: time.Hour}},
		window{"chats:rl:call:" + userID + ":" + conversationID, ratelimit.Rule{Limit: model.CallStartsPerConversationHour, Window: time.Hour}},
	)
}
