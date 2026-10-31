package biz

import (
	"context"
	"crypto/sha1" //nolint:gosec // a digest of the text for a cache key, not a security use
	"encoding/hex"
	"encoding/json"
	"strings"
	"time"

	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/chats/model"
)

type window struct {
	key  string
	rule ratelimit.Rule
}

// consume refuses with RATE_LIMITED on the first window that is full. A limiter error fails open,
// so a cache outage never blocks chat.
func (s *Service) consume(ctx context.Context, windows ...window) error {
	for _, w := range windows {
		res, err := s.limiter.Allow(ctx, w.key, w.rule)
		if err != nil {
			s.log.WarnContext(ctx, "chats: rate limiter unavailable, failing open", "err", err)
			return nil
		}
		if !res.Allowed {
			return model.RateLimited(res.RetryAfter)
		}
	}
	return nil
}

// consumeMessage is CHA-30, CHA-31, CHA-84: one message from userID into conversationID.
func (s *Service) consumeMessage(ctx context.Context, userID, conversationID string, kind enum.MessageKind) error {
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
	return s.consume(ctx, ws...)
}

// consumeGifSearch is CHA-72: GIF searches per member per minute.
func (s *Service) consumeGifSearch(ctx context.Context, userID string) error {
	return s.consume(ctx, window{"chats:rl:gif:" + userID, ratelimit.Rule{Limit: model.GifSearchesPerMinute, Window: time.Minute}})
}

// consumeCallStart is CHA-109: call starts per member and per conversation per hour.
func (s *Service) consumeCallStart(ctx context.Context, userID, conversationID string) error {
	return s.consume(ctx,
		window{"chats:rl:call:" + userID, ratelimit.Rule{Limit: model.CallStartsPerHour, Window: time.Hour}},
		window{"chats:rl:call:" + userID + ":" + conversationID, ratelimit.Rule{Limit: model.CallStartsPerConversationHour, Window: time.Hour}},
	)
}

// spamSeen is the conversations a text went to, with when (unix ms).
type spamSeen map[string]int64

// checkSpam is CHA-32: the same text to SpamConversations different conversations within
// SpamWindow flags the member (once, on reaching it) and the next conversation is refused. The
// cache being down fails open.
func (s *Service) checkSpam(ctx context.Context, userID, conversationID, text string) error {
	sum := sha1.Sum([]byte(strings.ToLower(text))) //nolint:gosec // cache key digest
	key := "chats:spam:" + userID + ":" + hex.EncodeToString(sum[:])
	now := s.clock.Now()
	var seen spamSeen
	raw, ok, err := s.cache.Get(ctx, key)
	if err != nil {
		s.log.WarnContext(ctx, "chats: spam check unavailable, failing open", "err", err)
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
		if err := s.cache.Set(ctx, key, raw, model.SpamWindow); err != nil {
			s.log.WarnContext(ctx, "chats: spam check write failed", "err", err)
		}
	}
	if len(seen) == model.SpamConversations {
		return s.events.Publish(ctx, model.TopicSpamSuspected, model.SpamSuspectedEvent{UserID: userID, ConversationID: conversationID})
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
