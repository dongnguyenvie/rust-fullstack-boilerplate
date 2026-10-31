package biz

import (
	"context"

	"api/module/matches/model"
)

// UnseenMatchesStore is what the unseen replay needs from storage.
type UnseenMatchesStore interface {
	ReaderStore
	Unseen(ctx context.Context, viewerID string, limit int) ([]model.Match, error)
}

// UnseenMatches is MAT-12: unseen active matches, newest first; the client replays the first 3.
type UnseenMatches struct {
	store  UnseenMatchesStore
	reader reader
}

// NewUnseenMatches returns the use case.
func NewUnseenMatches(store UnseenMatchesStore, d Deps) *UnseenMatches {
	return &UnseenMatches{store: store, reader: newReader(store, d)}
}

// Run reads the viewer's unseen matches.
func (u *UnseenMatches) Run(ctx context.Context, viewerID string) ([]MatchView, error) {
	rows, err := u.store.Unseen(ctx, viewerID, model.UnseenMatchesMax)
	if err != nil {
		return nil, err
	}
	return u.reader.views(ctx, viewerID, rows)
}
