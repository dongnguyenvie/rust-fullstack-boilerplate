package biz

import (
	"context"

	"api/module/swipes/model"
)

// ExportSwipe is one swipe of the export file (model.ExportSwipe; internal/app names it here).
type ExportSwipe = model.ExportSwipe

// ExportStore is what the export needs from storage.
type ExportStore interface {
	// Export lists the member's swipes, oldest first.
	Export(ctx context.Context, userID string) ([]ExportSwipe, error)
}

// Export is the swipes part of the member's data export (ACC-141).
type Export struct{ store ExportStore }

// NewExport returns the use case.
func NewExport(store ExportStore, _ Deps) *Export { return &Export{store: store} }

// Run lists the member's swipes for swipes.json.
func (u *Export) Run(ctx context.Context, userID string) ([]ExportSwipe, error) {
	return u.store.Export(ctx, userID)
}
