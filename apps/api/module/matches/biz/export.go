package biz

import (
	"context"

	"api/module/matches/model"
)

// ExportMatch is one match of the export file (model.ExportMatch;
// internal/app/adapters_users.go names it here).
type ExportMatch = model.ExportMatch

// ExportStore is what the export needs from storage.
type ExportStore interface {
	// AllOf is every match of the member, active or ended, oldest first.
	AllOf(ctx context.Context, userID string) ([]model.Match, error)
}

// Export is the matches part of the member's data export (ACC-141).
type Export struct{ store ExportStore }

// NewExport returns the use case.
func NewExport(store ExportStore, _ Deps) *Export { return &Export{store: store} }

// Run lists the member's matches for matches.json.
func (u *Export) Run(ctx context.Context, userID string) ([]ExportMatch, error) {
	rows, err := u.store.AllOf(ctx, userID)
	out := make([]ExportMatch, len(rows))
	for i, m := range rows {
		out[i] = ExportMatch{
			ID: m.ID, OtherID: m.Other(userID), MatchedAt: m.CreatedAt, SuperLike: m.IsSuperLike,
			EndedAt: m.UnmatchedAt, EndedByMe: m.UnmatchedByID != nil && *m.UnmatchedByID == userID,
		}
	}
	return out, err
}
