package biz

import (
	"context"

	"api/internal/enum"
	filesport "api/module/files/port"
	"api/module/support/model"
)

// ScreenshotUploadInput is a request for a screenshot upload slot.
type ScreenshotUploadInput struct {
	Filename    string
	ContentType string
	FileSize    int
}

// CreateScreenshotUpload is APP-20b step 1: a private presigned PUT; the feature is always
// SUPPORT_SCREENSHOT.
func (s *Service) CreateScreenshotUpload(ctx context.Context, userID string, in ScreenshotUploadInput) (filesport.Upload, error) {
	return s.files.Presign(ctx, userID, filesport.PresignInput{
		Filename: in.Filename, ContentType: in.ContentType, FileSize: in.FileSize,
		FeatureType: enum.FileFeatureTypeSupportScreenshot,
	})
}

// ConfirmScreenshotUpload is APP-20b step 3: confirms the member's own SUPPORT_SCREENSHOT upload;
// any other file is INVALID_ATTACHMENT.
func (s *Service) ConfirmScreenshotUpload(ctx context.Context, userID, fileID string) (filesport.File, error) {
	f, err := s.files.Get(ctx, fileID, userID)
	if err != nil {
		return filesport.File{}, err
	}
	if f.FeatureType != enum.FileFeatureTypeSupportScreenshot {
		return filesport.File{}, model.ErrInvalidAttachment
	}
	return s.files.Confirm(ctx, fileID, userID)
}
