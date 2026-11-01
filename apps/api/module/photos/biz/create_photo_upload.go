package biz

import (
	"context"

	"api/internal/enum"
	"api/module/photos/model"
)

// CreatePhotoUploadStore is what step 1 of a photo upload needs from storage.
type CreatePhotoUploadStore interface {
	CountActive(ctx context.Context, userID string) (int, error)
}

// CreatePhotoUpload is step 1 of a photo upload: a presigned PUT URL (PHO-1..3).
type CreatePhotoUpload struct {
	store CreatePhotoUploadStore
	d     Deps
}

// NewCreatePhotoUpload returns the use case.
func NewCreatePhotoUpload(store CreatePhotoUploadStore, d Deps) *CreatePhotoUpload {
	return &CreatePhotoUpload{store: store, d: d}
}

// Run checks the type, size and room, then asks files for a private slot.
func (u *CreatePhotoUpload) Run(ctx context.Context, userID, contentType string, sizeBytes int) (MediaUpload, error) {
	ext, ok := model.PhotoContentTypes[contentType]
	if !ok || sizeBytes < 1 || sizeBytes > model.PhotoMaxBytes {
		return MediaUpload{}, model.ErrPhotoInvalid
	}
	count, err := u.store.CountActive(ctx, userID)
	if err != nil {
		return MediaUpload{}, err
	}
	if count >= model.PhotosMax {
		return MediaUpload{}, model.ErrPhotosMax
	}
	// The original is never publicly readable (the files module makes private slots).
	slot, err := u.d.Files.Presign(ctx, userID, UploadRequest{
		Filename: model.PhotoUploadName + "." + ext, ContentType: contentType, Size: sizeBytes,
		FeatureType: enum.FileFeatureTypeProfilePhoto,
	})
	if err != nil {
		return MediaUpload{}, err
	}
	return MediaUpload{UploadID: slot.FileID, URL: slot.URL, Headers: slot.Headers, ExpiresAt: slot.ExpiresAt}, nil
}
