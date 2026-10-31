package biz

import (
	"context"

	"api/internal/enum"
	filesport "api/module/files/port"
)

// ScreenshotUploadInput is a request for a screenshot upload slot.
type ScreenshotUploadInput struct {
	Filename    string
	ContentType string
	FileSize    int
}

// CreateScreenshotUpload is APP-20b step 1: a private presigned PUT; the feature is always
// SUPPORT_SCREENSHOT.
type CreateScreenshotUpload struct{ d Deps }

// NewCreateScreenshotUpload returns the use case.
func NewCreateScreenshotUpload(d Deps) *CreateScreenshotUpload { return &CreateScreenshotUpload{d: d} }

// Run presigns the upload for the member.
func (u *CreateScreenshotUpload) Run(ctx context.Context, userID string, in ScreenshotUploadInput) (filesport.Upload, error) {
	return u.d.Files.Presign(ctx, userID, filesport.PresignInput{
		Filename: in.Filename, ContentType: in.ContentType, FileSize: in.FileSize,
		FeatureType: enum.FileFeatureTypeSupportScreenshot,
	})
}
