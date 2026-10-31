package biz

import (
	"context"

	"api/module/matches/model"
)

// OnMessageSentStore is what keeping a match needs from storage.
type OnMessageSentStore interface {
	ClearExpiry(ctx context.Context, matchID string) error
}

// OnMessageSent is MAT-61 on chats.messageSent: the first visible message keeps the match for
// good. It is idempotent (ENG-474).
type OnMessageSent struct{ store OnMessageSentStore }

// NewOnMessageSent returns the listener.
func NewOnMessageSent(store OnMessageSentStore, _ Deps) *OnMessageSent {
	return &OnMessageSent{store: store}
}

// Run clears the match's expiry.
func (u *OnMessageSent) Run(ctx context.Context, e model.MessageSentEvent) error {
	if e.MatchID == "" {
		return nil
	}
	return u.store.ClearExpiry(ctx, e.MatchID)
}
