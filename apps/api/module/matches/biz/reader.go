package biz

import (
	"context"
	"time"

	"api/common/paging"
	"api/module/matches/model"
	profilesport "api/module/profiles/port"
)

// MatchModel is the MAT-10 "It's a match" payload and one row of the match list.
type MatchModel struct {
	ID          string                     `json:"id"`
	Other       profilesport.PublicProfile `json:"other"`
	CreatedAt   time.Time                  `json:"createdAt"`
	IsSuperLike bool                       `json:"isSuperLike" doc:"True if either swipe was a super like"`
	IsNew       bool                       `json:"isNew" doc:"MAT-12: the viewer has not seen this match yet"`
	ExpiresAt   *time.Time                 `json:"expiresAt" doc:"MAT-60: when the match ends unless someone writes; null = never expires"`
	CanExtend   bool                       `json:"canExtend" doc:"MAT-64: extendMatch would succeed now"`
}

type matchCursor struct {
	T  time.Time `json:"t"`
	ID string    `json:"id"`
}

// Reader is a member's matches as they read them: the MAT-10 payload, one active match (P3.4),
// the unseen replay and the seen marker (MAT-12), and the paged list (MAT-20..24).
type Reader struct {
	store Store
	d     Deps
}

// NewReader returns the reader.
func NewReader(store Store, d Deps) *Reader { return &Reader{store: store, d: d} }

// Outputs are the payloads for viewerID; a match whose other member is hidden is left out.
func (r *Reader) Outputs(ctx context.Context, viewerID string, rows []model.Match) ([]MatchModel, error) {
	others := make([]string, len(rows))
	for i, m := range rows {
		others[i] = m.Other(viewerID)
	}
	profiles, err := r.d.Profiles.PublicProfiles(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	now := r.d.Clock.Now()
	items := []MatchModel{}
	for _, m := range rows {
		p, ok := profiles[m.Other(viewerID)]
		if !ok {
			continue
		}
		items = append(items, MatchModel{
			ID: m.ID, Other: p, CreatedAt: m.CreatedAt, IsSuperLike: m.IsSuperLike,
			IsNew: m.IsNewFor(viewerID), ExpiresAt: m.ExpiresAt, CanExtend: m.CanExtend(now),
		})
	}
	return items, nil
}

// Active is a match the viewer is in and that is still active, or NOT_FOUND (P3.4).
func (r *Reader) Active(ctx context.Context, viewerID, matchID string) (*model.Match, error) {
	m, err := r.store.ActiveFor(ctx, viewerID, matchID)
	if err != nil {
		return nil, err
	}
	if m == nil {
		return nil, model.ErrNotFound
	}
	return m, nil
}

// Match is MAT-10 / MAT-13: the "It's a match" screen for one match.
func (r *Reader) Match(ctx context.Context, viewerID, matchID string) (MatchModel, error) {
	m, err := r.Active(ctx, viewerID, matchID)
	if err != nil {
		return MatchModel{}, err
	}
	out, err := r.Outputs(ctx, viewerID, []model.Match{*m})
	if err != nil {
		return MatchModel{}, err
	}
	if len(out) == 0 {
		return MatchModel{}, model.ErrNotFound
	}
	return out[0], nil
}

// Unseen is MAT-12: unseen active matches, newest first; the client replays the first 3.
func (r *Reader) Unseen(ctx context.Context, viewerID string) ([]MatchModel, error) {
	rows, err := r.store.Unseen(ctx, viewerID, model.UnseenMatchesMax)
	if err != nil {
		return nil, err
	}
	return r.Outputs(ctx, viewerID, rows)
}

// MarkSeen is MAT-12: idempotent; the first call sets the viewer's timestamp.
func (r *Reader) MarkSeen(ctx context.Context, viewerID, matchID string) error {
	m, err := r.Active(ctx, viewerID, matchID)
	if err != nil {
		return err
	}
	return r.store.MarkSeen(ctx, *m, viewerID, r.d.Clock.Now())
}

// List is MAT-20..24: active matches, newest first. Suspended or blocked members drop out.
func (r *Reader) List(ctx context.Context, viewerID string, first int, after string) (paging.Page[MatchModel], error) {
	size := first
	if size <= 0 {
		size = model.MatchesPageSize
	}
	size = min(size, model.MatchesPageMax)
	var c matchCursor
	// A malformed cursor restarts the list.
	if after == "" || paging.Decode(after, &c) != nil {
		c = matchCursor{}
	}
	rows, err := r.store.List(ctx, viewerID, c.T, c.ID, size+1)
	if err != nil {
		return paging.Page[MatchModel]{}, err
	}
	page, err := paging.Build(rows, paging.Input{First: size, After: after}, func(m model.Match) any {
		return matchCursor{T: m.CreatedAt, ID: m.ID}
	})
	if err != nil {
		return paging.Page[MatchModel]{}, err
	}
	items, err := r.Outputs(ctx, viewerID, page.Data)
	if err != nil {
		return paging.Page[MatchModel]{}, err
	}
	return paging.Page[MatchModel]{Data: items, PageInfo: page.PageInfo}, nil
}
