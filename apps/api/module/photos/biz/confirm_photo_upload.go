package biz

import (
	"context"
	"encoding/json"

	"api/common/ids"
	"api/internal/enum"
	"api/module/photos/model"
)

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
func (s *Service) ConfirmPhotoUpload(ctx context.Context, userID string, in ConfirmPhotoInput) (Photo, error) {
	if min(in.Width, in.Height) < model.PhotoMinSidePx {
		return Photo{}, model.ErrPhotoInvalid
	}
	existing, err := s.Store.PhotoByFile(ctx, userID, in.UploadID)
	if err != nil {
		return Photo{}, err
	}
	if existing != nil {
		return s.photoDTO(ctx, *existing)
	}

	// Checks the object exists with the declared size and type.
	file, err := s.Files.Confirm(ctx, in.UploadID, userID)
	if err != nil {
		return Photo{}, err
	}
	if file.FeatureType != enum.FileFeatureTypeProfilePhoto {
		return Photo{}, model.ErrPhotoInvalid
	}

	var photo model.Photo
	created := false
	err = s.Store.Locked(ctx, photoLock(userID), func(tx Store) error {
		again, err := tx.PhotoByFile(ctx, userID, file.ID)
		if err != nil || again != nil {
			if again != nil {
				photo = *again
			}
			return err
		}
		count, err := tx.CountActive(ctx, userID)
		if err != nil {
			return err
		}
		if count >= model.PhotosMax {
			return model.ErrPhotosMax
		}
		attached, err := s.Files.Attach(ctx, file.ID, userID)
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
		now := s.Clock.Now()
		if position < count {
			if err := tx.ShiftPositions(ctx, userID, position, now); err != nil {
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
		created = true
		return tx.CreatePhoto(ctx, &photo)
	})
	if err != nil {
		return Photo{}, err
	}
	if created {
		s.publish(ctx, model.TopicPhotoUploaded, model.PhotoUploaded{
			PhotoID: photo.ID, UserID: userID, FileID: photo.FileID, StorageKey: photo.StorageKey,
			Bucket: photo.Bucket, ModerationStatus: photo.ModerationStatus,
		})
	}
	return s.photoDTO(ctx, photo)
}

// publish sends a domain event; a failure is logged and never fails the request (ENG-36).
func (s *Service) publish(ctx context.Context, topic string, payload any) {
	data, err := json.Marshal(payload)
	if err == nil {
		err = s.PubSub.Publish(ctx, topic, data)
	}
	if err != nil {
		s.Log.ErrorContext(ctx, "photos: publish failed", "topic", topic, "err", err)
	}
}
