package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/safety/model"
)

// SentAnywayStore is what the "Send anyway" count needs from storage.
type SentAnywayStore interface {
	CreateConfirmation(ctx context.Context, c *model.OffensiveSendConfirmation) error
	CountConfirmations(ctx context.Context, userID string, since time.Time) (int, error)
}

// SentAnyway is CHA-65 / CHA-66: count the "Send anyway" (ids only) and flag at 5 within 7 days.
type SentAnyway struct {
	store SentAnywayStore
	raise *RaiseFlag
	d     Deps
}

// NewSentAnyway returns the use case.
func NewSentAnyway(store SentAnywayStore, raise *RaiseFlag, d Deps) *SentAnyway {
	return &SentAnyway{store: store, raise: raise, d: d}
}

// Run records the confirmation; a failure is logged, never returned (the message is already sent).
func (u *SentAnyway) Run(ctx context.Context, userID, conversationID, messageID string) {
	now := u.d.Clock.Now()
	err := u.store.CreateConfirmation(ctx, &model.OffensiveSendConfirmation{
		ID: ids.New(), UserID: userID, ConversationID: conversationID, MessageID: messageID, CreatedAt: now,
	})
	if err == nil {
		var n int
		if n, err = u.store.CountConfirmations(ctx, userID, now.Add(-model.Rules.SentAnywayWindow)); err == nil && n >= model.Rules.SentAnywayFlagCount {
			_, err = u.raise.Run(ctx, userID, enum.UserFlagTypeOffensiveMessages, enum.ModerationPriorityNormal,
				map[string]any{"count": n, "windowDays": int(model.Rules.SentAnywayWindow / model.Day)})
		}
	}
	if err != nil {
		u.d.Log.ErrorContext(ctx, "safety: send-anyway handling failed", "userId", userID, "err", err)
	}
}
