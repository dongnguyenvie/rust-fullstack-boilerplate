package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// CompactPositionsStore is what closing position gaps needs from storage.
type CompactPositionsStore interface {
	TxStore
	ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error)
	SetPosition(ctx context.Context, photoID string, position int, at time.Time) error
}

// compactPhotos rewrites positions 0..n-1 in the current order; the caller holds the member's
// photo lock inside a transaction.
func compactPhotos(ctx context.Context, store CompactPositionsStore, d Deps, userID string) error {
	rows, err := store.ActivePhotos(ctx, userID)
	if err != nil {
		return err
	}
	now := d.Clock.Now()
	for position, row := range rows {
		if row.Position != position {
			if err := store.SetPosition(ctx, row.ID, position, now); err != nil {
				return err
			}
		}
	}
	return nil
}
