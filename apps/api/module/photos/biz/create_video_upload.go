package biz

import (
	"context"

	"api/internal/enum"
)

// CreateVideoUpload is step 1 of the profile video upload (PRO-150, PRO-151).
type CreateVideoUpload struct{ d Deps }

// NewCreateVideoUpload returns the use case.
func NewCreateVideoUpload(d Deps) *CreateVideoUpload { return &CreateVideoUpload{d: d} }

// Run checks type, size and duration, then asks files for a private slot.
func (u *CreateVideoUpload) Run(ctx context.Context, userID, contentType string, sizeBytes, durationMs int) (MediaUpload, error) {
	ext, err := checkVideo(contentType, sizeBytes, durationMs)
	if err != nil {
		return MediaUpload{}, err
	}
	slot, err := u.d.Files.Presign(ctx, userID, UploadRequest{
		Filename: "video." + ext, ContentType: contentType, Size: sizeBytes,
		FeatureType: enum.FileFeatureTypeProfileVideo,
	})
	if err != nil {
		return MediaUpload{}, err
	}
	return MediaUpload{UploadID: slot.FileID, UploadURL: slot.URL, ExpiresAt: slot.ExpiresAt}, nil
}
