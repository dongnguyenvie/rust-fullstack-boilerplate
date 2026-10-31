package biz

import "context"

// Match is MAT-10 / MAT-13: the "It's a match" screen for one match.
type Match struct{ reader reader }

// NewMatch returns the use case.
func NewMatch(store ReaderStore, d Deps) *Match { return &Match{reader: newReader(store, d)} }

// Run reads one active match of the viewer, or NOT_FOUND.
func (u *Match) Run(ctx context.Context, viewerID, matchID string) (MatchView, error) {
	return u.reader.view(ctx, viewerID, matchID)
}
