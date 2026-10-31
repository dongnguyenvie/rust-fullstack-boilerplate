package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// ReorderPhotosStore is what reordering needs from storage.
type ReorderPhotosStore interface {
	TxStore
	ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error)
	SetPosition(ctx context.Context, photoID string, position int, at time.Time) error
}

// ReorderPhotos takes the complete ordered list of the member's photo ids (PRO-22).
type ReorderPhotos struct {
	store ReorderPhotosStore
	d     Deps
	urls  urls
}

// NewReorderPhotos returns the use case.
func NewReorderPhotos(store ReorderPhotosStore, d Deps) *ReorderPhotos {
	return &ReorderPhotos{store: store, d: d, urls: newURLs(d)}
}

// Run rewrites the positions and returns the photos in the new order.
func (u *ReorderPhotos) Run(ctx context.Context, userID string, photoIDs []string) ([]Photo, error) {
	var rows []model.Photo
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, photoLock(userID)); err != nil {
			return err
		}
		current, err := u.store.ActivePhotos(ctx, userID)
		if err != nil {
			return err
		}
		known := make(map[string]bool, len(current))
		for _, p := range current {
			known[p.ID] = true
		}
		seen := make(map[string]bool, len(photoIDs))
		if len(photoIDs) != len(known) {
			return model.ErrInvalidOrder
		}
		for _, id := range photoIDs {
			if !known[id] || seen[id] {
				return model.ErrInvalidOrder
			}
			seen[id] = true
		}
		// No unique index on position, so rows can be rewritten in place.
		now := u.d.Clock.Now()
		for position, id := range photoIDs {
			if err := u.store.SetPosition(ctx, id, position, now); err != nil {
				return err
			}
		}
		rows, err = u.store.ActivePhotos(ctx, userID)
		return err
	})
	if err != nil {
		return nil, err
	}
	return u.urls.photos(ctx, rows)
}
