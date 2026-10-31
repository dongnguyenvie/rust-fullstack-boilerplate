package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/photos/model"
)

// ConfirmPhotoUploadStore is what step 2 of a photo upload needs from storage.
type ConfirmPhotoUploadStore interface {
	TxStore
	PhotoByFile(ctx context.Context, userID, fileID string) (*model.Photo, error)
	CountActive(ctx context.Context, userID string) (int, error)
	ShiftPositions(ctx context.Context, userID string, from int, at time.Time) error
	CreatePhoto(ctx context.Context, p *model.Photo) error
}

// ConfirmPhotoInput is step 2 of a photo upload.
type ConfirmPhotoInput struct {
	UploadID string
	Width    int
	Height   int
	// Position is the intended 0-based slot; later photos shift down. Nil or too large means last,
	// so parallel uploads keep their order.
	Position *int
}

// ConfirmPhotoUpload creates the photo PENDING at its slot after the PUT. Idempotent: a retried
// confirm returns the photo the first one created. A new photo is handed to moderation (MOD-3).
type ConfirmPhotoUpload struct {
	store ConfirmPhotoUploadStore
	d     Deps
	urls  urls
}

// NewConfirmPhotoUpload returns the use case.
func NewConfirmPhotoUpload(store ConfirmPhotoUploadStore, d Deps) *ConfirmPhotoUpload {
	return &ConfirmPhotoUpload{store: store, d: d, urls: newURLs(d)}
}

// Run confirms the upload and stores the photo; photos.photoUploaded commits with the row.
func (u *ConfirmPhotoUpload) Run(ctx context.Context, userID string, in ConfirmPhotoInput) (Photo, error) {
	if min(in.Width, in.Height) < model.PhotoMinSidePx {
		return Photo{}, model.ErrPhotoInvalid
	}
	existing, err := u.store.PhotoByFile(ctx, userID, in.UploadID)
	if err != nil {
		return Photo{}, err
	}
	if existing != nil {
		return u.urls.photo(ctx, *existing)
	}

	// Checks the object exists with the declared size and type.
	file, err := u.d.Files.Confirm(ctx, in.UploadID, userID)
	if err != nil {
		return Photo{}, err
	}
	if file.FeatureType != enum.FileFeatureTypeProfilePhoto {
		return Photo{}, model.ErrPhotoInvalid
	}

	var photo model.Photo
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, photoLock(userID)); err != nil {
			return err
		}
		again, err := u.store.PhotoByFile(ctx, userID, file.ID)
		if err != nil || again != nil {
			if again != nil {
				photo = *again
			}
			return err
		}
		count, err := u.store.CountActive(ctx, userID)
		if err != nil {
			return err
		}
		if count >= model.PhotosMax {
			return model.ErrPhotosMax
		}
		attached, err := u.d.Files.Attach(ctx, file.ID, userID)
		if err != nil {
			return err
		}
		if !attached {
			return model.ErrFileUnavailable
		}
		position := count
		if in.Position != nil && *in.Position >= 0 && *in.Position < count {
			position = *in.Position
		}
		now := u.d.Clock.Now()
		if position < count {
			if err := u.store.ShiftPositions(ctx, userID, position, now); err != nil {
				return err
			}
		}
		photo = model.Photo{
			ID: ids.New(), UserID: userID, FileID: file.ID, StorageKey: file.Key, Bucket: file.Bucket,
			Position: position, Width: in.Width, Height: in.Height, ContentType: file.ContentType,
			SizeBytes: file.Size,
			// MOD-1: every photo starts pending; moderation's screening decides.
			ModerationStatus: enum.PhotoModerationStatusPending,
			CreatedAt:        now, UpdatedAt: now,
		}
		if err := u.store.CreatePhoto(ctx, &photo); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicPhotoUploaded, model.PhotoUploaded{
			PhotoID: photo.ID, UserID: userID, FileID: photo.FileID, StorageKey: photo.StorageKey,
			Bucket: photo.Bucket, ModerationStatus: photo.ModerationStatus,
		})
	})
	if err != nil {
		return Photo{}, err
	}
	return u.urls.photo(ctx, photo)
}
