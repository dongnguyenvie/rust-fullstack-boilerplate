package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/photos/model"
)

// DeletePhotoStore is what deletePhoto needs from storage.
type DeletePhotoStore interface {
	CompactPositionsStore
	LivePhoto(ctx context.Context, userID, photoID string) (*model.Photo, error)
	CountUsable(ctx context.Context, userID string) (int, error)
	SoftDeletePhoto(ctx context.Context, photoID string, at time.Time) (bool, error)
}

// DeletePhoto soft-deletes one of the member's photos and closes the gap. After onboarding the
// member keeps at least PhotosMin usable photos; removing a rejected one never lowers that count
// (PRO-23). The files cleanup removes the original in the background.
type DeletePhoto struct {
	store DeletePhotoStore
	d     Deps
	blur  blurrer
}

// NewDeletePhoto returns the use case.
func NewDeletePhoto(store DeletePhotoStore, d Deps) *DeletePhoto {
	return &DeletePhoto{store: store, d: d, blur: newBlurrer(d)}
}

// Run deletes photoID of the member, or NOT_FOUND.
func (u *DeletePhoto) Run(ctx context.Context, userID, photoID string) error {
	minimum, err := u.d.Members.OnboardingCompleted(ctx, userID)
	if err != nil {
		return err
	}
	var fileID string
	err = u.store.InTx(ctx, func(ctx context.Context) error {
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
		if photo.ModerationStatus != enum.PhotoModerationStatusRejected && minimum {
			usable, err := u.store.CountUsable(ctx, userID)
			if err != nil {
				return err
			}
			if usable-1 < model.PhotosMin {
				return model.ErrPhotosMin
			}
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
	u.blur.delete(ctx, userID, photoID)
	return nil
}
