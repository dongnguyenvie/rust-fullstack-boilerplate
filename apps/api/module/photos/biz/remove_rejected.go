package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// RemoveRejectedStore is what removing a rejected photo needs from storage.
type RemoveRejectedStore interface {
	CompactPositionsStore
	RejectedPhoto(ctx context.Context, photoID string) (*model.Photo, error)
	SoftDeletePhoto(ctx context.Context, photoID string, at time.Time) (bool, error)
}

// RemoveRejected takes off a photo still REJECTED 30 days after the decision (MOD-7, moderation's
// purge).
type RemoveRejected struct {
	store RemoveRejectedStore
	d     Deps
	blur  blurrer
}

// NewRemoveRejected returns the use case.
func NewRemoveRejected(store RemoveRejectedStore, d Deps) *RemoveRejected {
	return &RemoveRejected{store: store, d: d, blur: newBlurrer(d)}
}

// Run removes photoID; false when the owner already deleted it or it is no longer rejected.
func (u *RemoveRejected) Run(ctx context.Context, photoID string) (bool, error) {
	photo, err := u.store.RejectedPhoto(ctx, photoID)
	if err != nil || photo == nil {
		return false, err
	}
	removed := false
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, photoLock(photo.UserID)); err != nil {
			return err
		}
		again, err := u.store.RejectedPhoto(ctx, photoID)
		if err != nil || again == nil {
			return err
		}
		if removed, err = u.store.SoftDeletePhoto(ctx, photoID, u.d.Clock.Now()); err != nil || !removed {
			return err
		}
		return compactPhotos(ctx, u.store, u.d, photo.UserID)
	})
	if err != nil || !removed {
		return false, err
	}
	releaseFile(ctx, u.d, photo.FileID)
	u.blur.delete(ctx, photo.UserID, photoID)
	return true, nil
}
