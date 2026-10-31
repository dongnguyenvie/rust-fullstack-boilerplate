package biz

import (
	"context"

	"api/module/chats/model"
)

// OnMatchCreatedStore is what opening the conversation of a new match needs from storage.
type OnMatchCreatedStore interface {
	OpenConversationStore
}

// OnMatchCreated is MAT-4 / CHA-1 on matches.created: the conversation of the match. It is
// idempotent (an open conversation is kept) and skips a match that already ended (ENG-474).
type OnMatchCreated struct {
	store OnMatchCreatedStore
	d     Deps
}

// NewOnMatchCreated returns the listener.
func NewOnMatchCreated(store OnMatchCreatedStore, d Deps) *OnMatchCreated {
	return &OnMatchCreated{store: store, d: d}
}

// Run opens the conversation.
func (u *OnMatchCreated) Run(ctx context.Context, e model.MatchCreatedEvent) error {
	if e.MatchID == "" {
		return nil
	}
	_, _, err := openForMatch(ctx, u.store, u.d, e.MatchID)
	return err
}
