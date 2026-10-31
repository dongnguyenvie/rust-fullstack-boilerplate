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

// CompactPositions closes the gaps of a member's photo set (moderation, after it removes a photo).
type CompactPositions struct {
	store CompactPositionsStore
	d     Deps
}

// NewCompactPositions returns the use case.
func NewCompactPositions(store CompactPositionsStore, d Deps) *CompactPositions {
	return &CompactPositions{store: store, d: d}
}

// Run compacts the member's positions under the member's lock.
func (u *CompactPositions) Run(ctx context.Context, userID string) error {
	return u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, photoLock(userID)); err != nil {
			return err
		}
		return compactPhotos(ctx, u.store, u.d, userID)
	})
}
