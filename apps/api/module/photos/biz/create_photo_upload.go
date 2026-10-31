package biz

import (
	"context"

	"api/internal/enum"
	"api/module/photos/model"
)

// CreatePhotoUpload is step 1 of a photo upload: a presigned PUT URL (PRO-20, PRO-21).
func (s *Service) CreatePhotoUpload(ctx context.Context, userID, contentType string, sizeBytes int) (MediaUpload, error) {
	ext, ok := model.PhotoContentTypes[contentType]
	if !ok || sizeBytes < 1 || sizeBytes > model.PhotoMaxBytes {
		return MediaUpload{}, model.ErrPhotoInvalid
	}
	count, err := s.Store.CountActive(ctx, userID)
	if err != nil {
		return MediaUpload{}, err
	}
	if count >= model.PhotosMax {
		return MediaUpload{}, model.ErrPhotosMax
	}
	// MOD-1: originals are never publicly readable (the files module makes private slots).
	slot, err := s.Files.Presign(ctx, userID, UploadRequest{
		Filename: model.PhotoUploadName + "." + ext, ContentType: contentType, Size: sizeBytes,
		FeatureType: enum.FileFeatureTypeProfilePhoto,
	})
	if err != nil {
		return MediaUpload{}, err
	}
	return MediaUpload{UploadID: slot.FileID, UploadURL: slot.URL, ExpiresAt: slot.ExpiresAt}, nil
}
