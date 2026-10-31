package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// DeletePhotoStore is what deletePhoto needs from storage.
type DeletePhotoStore interface {
	CompactPositionsStore
	LivePhoto(ctx context.Context, userID, photoID string) (*model.Photo, error)
	SoftDeletePhoto(ctx context.Context, photoID string, at time.Time) (bool, error)
}

// DeletePhoto soft-deletes one of the member's photos and closes the gap (PHO-7). There is no
// minimum. The files cleanup removes the original in the background.
type DeletePhoto struct {
	store DeletePhotoStore
	d     Deps
}

// NewDeletePhoto returns the use case.
func NewDeletePhoto(store DeletePhotoStore, d Deps) *DeletePhoto {
	return &DeletePhoto{store: store, d: d}
}

// Run deletes photoID of the member, or NOT_FOUND.
func (u *DeletePhoto) Run(ctx context.Context, userID, photoID string) error {
	var fileID string
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, photoLock(userID)); err != nil {
			return err
		}
		photo, err := u.store.LivePhoto(ctx, userID, photoID)
		if err != nil {
			return err
		}
		if photo == nil {
			return model.ErrNotFound
		}
		if _, err := u.store.SoftDeletePhoto(ctx, photo.ID, u.d.Clock.Now()); err != nil {
			return err
		}
		fileID = photo.FileID
		return compactPhotos(ctx, u.store, u.d, userID)
	})
	if err != nil {
		return err
	}
	releaseFile(ctx, u.d, fileID)
	return nil
}
