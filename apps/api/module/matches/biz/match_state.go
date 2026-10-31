package biz

import (
	"context"
	"time"

	"api/module/matches/model"
)

// MatchStateStore is what the match state reads need from storage.
type MatchStateStore interface {
	Find(ctx context.Context, id string) (*model.Match, error)
	// EndedSince lists the member's matches that ended after since, newest end first.
	EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]model.Match, error)
}

// MatchState is what other modules read of matches (the port): the push-relevant state of one
// match (NTF-1, MAT-65) and the member's ended matches (SAF-13).
type MatchState struct {
	store MatchStateStore
	d     Deps
}

// NewMatchState returns the reads.
func NewMatchState(store MatchStateStore, d Deps) *MatchState {
	return &MatchState{store: store, d: d}
}

// Find is one match, or nil; hasMessage is only looked up for an active match.
func (u *MatchState) Find(ctx context.Context, matchID string) (m *model.Match, hasMessage bool, err error) {
	m, err = u.store.Find(ctx, matchID)
	if err != nil || m == nil || m.UnmatchedAt != nil {
		return m, false, err
	}
	written, err := u.d.Conversations.WithMessage(ctx, []string{m.ID})
	return m, written[m.ID], err
}

// EndedSince lists the member's matches that ended after since, newest end first.
func (u *MatchState) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]model.Match, error) {
	return u.store.EndedSince(ctx, userID, since, limit)
}
