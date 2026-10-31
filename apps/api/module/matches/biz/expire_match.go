package biz

import (
	"context"
	"time"

	"api/module/matches/model"
)

// Conversations reads the conversations of matches (chats module).
type Conversations interface {
	// WithMessage is the set of matchIDs whose conversation has a message (MAT-61).
	WithMessage(ctx context.Context, matchIDs []string) (map[string]bool, error)
}

// ExpireMatchStore is what expiry needs from storage.
type ExpireMatchStore interface {
	EndMatchStore
	Find(ctx context.Context, id string) (*model.Match, error)
	ClearExpiry(ctx context.Context, matchID string) error
	Due(ctx context.Context, now time.Time, limit int) ([]model.Match, error)
}

// ExpireMatch is MAT-62: the matches.expire job at expires_at and the hourly sweep that ends the
// due matches a lost job missed.
type ExpireMatch struct {
	store ExpireMatchStore
	end   *EndMatch
	d     Deps
}

// NewExpireMatch returns the use case.
func NewExpireMatch(store ExpireMatchStore, d Deps) *ExpireMatch {
	return &ExpireMatch{store: store, end: NewEndMatch(store, d), d: d}
}

// Run is the job. It re-reads the row: an ended match, a moved or cleared expires_at, or a
// conversation with a message is left alone (the last clears the expiry, MAT-61).
func (u *ExpireMatch) Run(ctx context.Context, j model.ExpireJob) (bool, error) {
	match, err := u.store.Find(ctx, j.MatchID)
	if err != nil || match == nil || match.UnmatchedAt != nil || match.ExpiresAt == nil {
		return false, err
	}
	now := u.d.Clock.Now()
	if match.ExpiresAt.UnixMilli() != j.ExpiresAt || match.ExpiresAt.After(now) {
		return false, nil
	}
	written, err := u.d.Conversations.WithMessage(ctx, []string{match.ID})
	if err != nil {
		return false, err
	}
	if written[match.ID] {
		return false, u.store.ClearExpiry(ctx, match.ID)
	}
	return u.end.End(ctx, *match, model.EndedExpired, nil, &now)
}

// Sweep is the backstop: due matches a lost job missed. Returns how many ended.
func (u *ExpireMatch) Sweep(ctx context.Context) (int, error) {
	due, err := u.store.Due(ctx, u.d.Clock.Now(), model.SweepBatch)
	if err != nil {
		return 0, err
	}
	ended := 0
	for _, row := range due {
		ok, err := u.Run(ctx, model.ExpireJob{MatchID: row.ID, ExpiresAt: row.ExpiresAt.UnixMilli()})
		if err != nil {
			return ended, err
		}
		if ok {
			ended++
		}
	}
	return ended, nil
}
