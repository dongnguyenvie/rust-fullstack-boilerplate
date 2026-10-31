package biz

import (
	"context"
	"time"

	"api/common/paging"
	"api/module/matches/model"
)

// MatchesStore is what the match list needs from storage.
type MatchesStore interface {
	ReaderStore
	// List pages the viewer's active matches, newest first, after the keyset (zero = start).
	List(ctx context.Context, viewerID string, afterAt time.Time, afterID string, limit int) ([]model.Match, error)
}

// matchCursor is the opaque keyset of the list (JSON in the cursor, not a wire schema).
type matchCursor struct {
	T  time.Time
	ID string
}

// Matches is MAT-20..24: the viewer's active matches, newest first. Suspended, hidden or blocked
// members drop out.
type Matches struct {
	store  MatchesStore
	reader reader
	d      Deps
}

// NewMatches returns the use case.
func NewMatches(store MatchesStore, d Deps) *Matches {
	return &Matches{store: store, reader: newReader(store, d), d: d}
}

// Run reads one page; a malformed cursor restarts the list.
func (u *Matches) Run(ctx context.Context, viewerID string, first int, after string) (paging.Page[MatchView], error) {
	size := first
	if size <= 0 {
		size = model.MatchesPageSize
	}
	size = min(size, model.MatchesPageMax)
	var c matchCursor
	if after == "" || paging.Decode(after, &c) != nil {
		c = matchCursor{}
	}
	rows, err := u.store.List(ctx, viewerID, c.T, c.ID, size+1)
	if err != nil {
		return paging.Page[MatchView]{}, err
	}
	page, err := paging.Build(rows, paging.Input{First: size, After: after}, func(m model.Match) any {
		return matchCursor{T: m.CreatedAt, ID: m.ID}
	})
	if err != nil {
		return paging.Page[MatchView]{}, err
	}
	items, err := u.reader.views(ctx, viewerID, page.Data)
	if err != nil {
		return paging.Page[MatchView]{}, err
	}
	return paging.Page[MatchView]{Data: items, PageInfo: page.PageInfo}, nil
}
