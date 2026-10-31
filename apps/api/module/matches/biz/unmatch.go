package biz

import (
	"context"

	"api/module/matches/model"
)

// UnmatchStore is what unmatch needs from storage.
type UnmatchStore interface {
	ReaderStore
	EndMatchStore
}

// Unmatch is MAT-30..32: silent; either member; the match disappears for both, for good.
type Unmatch struct {
	reader reader
	end    *EndMatch
}

// NewUnmatch returns the use case.
func NewUnmatch(store UnmatchStore, d Deps) *Unmatch {
	return &Unmatch{reader: newReader(store, d), end: NewEndMatch(store, d)}
}

// Run ends the viewer's active match, or NOT_FOUND.
func (u *Unmatch) Run(ctx context.Context, viewerID, matchID string) error {
	match, err := u.reader.active(ctx, viewerID, matchID)
	if err != nil {
		return err
	}
	_, err = u.end.End(ctx, *match, model.EndedUnmatch, &viewerID, nil)
	return err
}
