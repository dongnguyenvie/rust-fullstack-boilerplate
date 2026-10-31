package biz

import (
	"context"
	"time"

	"api/module/matches/model"
)

// MarkMatchSeenStore is what the seen marker needs from storage.
type MarkMatchSeenStore interface {
	ReaderStore
	MarkSeen(ctx context.Context, m model.Match, viewerID string, now time.Time) error
}

// MarkMatchSeen is MAT-12: idempotent; the first call sets the viewer's timestamp.
type MarkMatchSeen struct {
	store  MarkMatchSeenStore
	reader reader
	d      Deps
}

// NewMarkMatchSeen returns the use case.
func NewMarkMatchSeen(store MarkMatchSeenStore, d Deps) *MarkMatchSeen {
	return &MarkMatchSeen{store: store, reader: newReader(store, d), d: d}
}

// Run marks the viewer's active match seen.
func (u *MarkMatchSeen) Run(ctx context.Context, viewerID, matchID string) error {
	m, err := u.reader.active(ctx, viewerID, matchID)
	if err != nil {
		return err
	}
	return u.store.MarkSeen(ctx, *m, viewerID, u.d.Clock.Now())
}
