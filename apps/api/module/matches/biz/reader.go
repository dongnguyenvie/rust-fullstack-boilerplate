package biz

import (
	"context"
	"time"

	"api/module/matches/model"
	profilesport "api/module/profiles/port"
)

// Profiles renders public cards (profiles module); hidden members are missing.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]profilesport.PublicProfile, error)
}

// ReaderStore is what the shared reader needs from storage.
type ReaderStore interface {
	// ActiveFor is an active match the viewer is in.
	ActiveFor(ctx context.Context, viewerID, matchID string) (*model.Match, error)
}

// MatchView is one match as its member sees it: the MAT-10 "It's a match" payload and one row of
// the match list.
type MatchView struct {
	ID          string
	Other       profilesport.PublicProfile
	CreatedAt   time.Time
	IsSuperLike bool
	// IsNew is MAT-12: the viewer has not seen this match yet.
	IsNew     bool
	ExpiresAt *time.Time
	CanExtend bool
}

// reader is shared by the use cases (ENG-481): one active match of the viewer (P3.4) and the
// views of rows.
type reader struct {
	store ReaderStore
	d     Deps
}

func newReader(store ReaderStore, d Deps) reader { return reader{store: store, d: d} }

// views are the rows as viewerID sees them; a match whose other member is hidden is left out.
func (r reader) views(ctx context.Context, viewerID string, rows []model.Match) ([]MatchView, error) {
	others := make([]string, len(rows))
	for i, m := range rows {
		others[i] = m.Other(viewerID)
	}
	profiles, err := r.d.Profiles.PublicProfiles(ctx, viewerID, others)
	if err != nil {
		return nil, err
	}
	now := r.d.Clock.Now()
	out := []MatchView{}
	for _, m := range rows {
		p, ok := profiles[m.Other(viewerID)]
		if !ok {
			continue
		}
		out = append(out, MatchView{
			ID: m.ID, Other: p, CreatedAt: m.CreatedAt, IsSuperLike: m.IsSuperLike,
			IsNew: m.IsNewFor(viewerID), ExpiresAt: m.ExpiresAt, CanExtend: m.CanExtend(now),
		})
	}
	return out, nil
}

// active is a match the viewer is in and that is still active, or NOT_FOUND (P3.4).
func (r reader) active(ctx context.Context, viewerID, matchID string) (*model.Match, error) {
	m, err := r.store.ActiveFor(ctx, viewerID, matchID)
	if err != nil {
		return nil, err
	}
	if m == nil {
		return nil, model.ErrNotFound
	}
	return m, nil
}

// view is one active match of the viewer, or NOT_FOUND when it is not theirs or the other member
// is hidden.
func (r reader) view(ctx context.Context, viewerID, matchID string) (MatchView, error) {
	m, err := r.active(ctx, viewerID, matchID)
	if err != nil {
		return MatchView{}, err
	}
	out, err := r.views(ctx, viewerID, []model.Match{*m})
	if err != nil {
		return MatchView{}, err
	}
	if len(out) == 0 {
		return MatchView{}, model.ErrNotFound
	}
	return out[0], nil
}
