package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// OnMatchUnmatchedStore is what closing the conversation of an ended match needs from storage.
type OnMatchUnmatchedStore interface {
	OpenConversationStore
	CallsStore
	// ActiveCallsOfMatch returns the active calls of a match's conversation.
	ActiveCallsOfMatch(ctx context.Context, matchID string) ([]model.CallSession, error)
}

// OnMatchUnmatched is CHA-24..26 and CHA-115 on matches.unmatched: unmatch, block, deletion and
// ban all end the match; the conversation closes for both, then its active calls end. It is
// idempotent (ENG-474).
type OnMatchUnmatched struct {
	store OnMatchUnmatchedStore
	calls calls
	d     Deps
}

// NewOnMatchUnmatched returns the listener.
func NewOnMatchUnmatched(store OnMatchUnmatchedStore, d Deps) *OnMatchUnmatched {
	return &OnMatchUnmatched{store: store, calls: newCalls(store, d), d: d}
}

// Run closes the conversation and ends its calls; a failure to end a call is logged.
func (u *OnMatchUnmatched) Run(ctx context.Context, e model.MatchUnmatchedEvent) error {
	if e.MatchID == "" {
		return nil
	}
	if err := u.store.CloseForMatch(ctx, e.MatchID, u.d.Clock.Now()); err != nil {
		return err
	}
	active, err := u.store.ActiveCallsOfMatch(ctx, e.MatchID)
	if err == nil {
		err = u.calls.endAll(ctx, active, enum.CallEndReasonUnavailable)
	}
	if err != nil {
		u.d.Log.ErrorContext(ctx, "chats: ending the calls of a match failed", "match", e.MatchID, "err", err)
	}
	return nil
}
