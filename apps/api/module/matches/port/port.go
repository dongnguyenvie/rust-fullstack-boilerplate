// Package port is what other modules may use of the matches module: safety ends a pair's match on
// a block or report and lists the ended ones (SAF-4, SAF-13); the notifications push gate reads
// whether a match is still live (NTF-1, MAT-65). internal/app hands the Adapter to the consumers'
// interfaces.
package port

import (
	"context"
	"strings"
	"time"

	"api/module/matches/biz"
	"api/module/matches/model"
)

// State is the push-relevant state of one match.
type State struct {
	// Found is false when there is no such match.
	Found bool
	// Active is false once the match ended.
	Active    bool
	UserLowID string
	// UserHighID is the other member of the pair (stored in id order, MAT-2).
	UserHighID string
	ExpiresAt  *time.Time
	// HasMessage reports a conversation of the match with a message (MAT-61).
	HasMessage bool
}

// EndedMatch is a match of the member that ended.
type EndedMatch struct {
	MatchID   string
	OtherID   string
	MatchedAt time.Time
	EndedAt   time.Time
}

// Adapter answers other modules from the matches use cases.
type Adapter struct {
	matches *biz.Matches
	store   biz.PortStore
}

// New wraps the use cases and their reads.
func New(m *biz.Matches, s biz.PortStore) *Adapter { return &Adapter{matches: m, store: s} }

// State reads one match; HasMessage is only looked up for an active match.
func (a *Adapter) State(ctx context.Context, matchID string) (State, error) {
	m, err := a.store.Find(ctx, matchID)
	if err != nil || m == nil {
		return State{}, err
	}
	st := State{Found: true, Active: m.UnmatchedAt == nil, UserLowID: m.UserLowID, UserHighID: m.UserHighID, ExpiresAt: m.ExpiresAt}
	if st.Active {
		st.HasMessage, err = a.store.HasMessage(ctx, matchID)
	}
	return st, err
}

// EndBetween is SAF-4: ends the pair's live match with the reason (any case of a
// model.EndedReason value); a no-op without one.
func (a *Adapter) EndBetween(ctx context.Context, userA, userB, reason, actorID string) error {
	var by *string
	if actorID != "" {
		by = &actorID
	}
	_, err := a.matches.EndBetween(ctx, userA, userB, model.EndedReason(strings.ToLower(reason)), by)
	return err
}

// EndedSince lists the member's matches that ended after since, newest end first.
func (a *Adapter) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]EndedMatch, error) {
	rows, err := a.store.EndedSince(ctx, userID, since, limit)
	out := make([]EndedMatch, 0, len(rows))
	for _, m := range rows {
		if m.UnmatchedAt == nil {
			continue
		}
		out = append(out, EndedMatch{MatchID: m.ID, OtherID: m.Other(userID), MatchedAt: m.CreatedAt, EndedAt: *m.UnmatchedAt})
	}
	return out, err
}
