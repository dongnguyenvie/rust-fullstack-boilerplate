package biz

import (
	"context"

	"api/internal/enum"
	filesport "api/module/files/port"
	"api/module/support/model"
)

// ConfirmScreenshotUpload is APP-20b step 3: confirms the member's own SUPPORT_SCREENSHOT upload;
// any other file is INVALID_ATTACHMENT.
type ConfirmScreenshotUpload struct{ d Deps }

// NewConfirmScreenshotUpload returns the use case.
func NewConfirmScreenshotUpload(d Deps) *ConfirmScreenshotUpload {
	return &ConfirmScreenshotUpload{d: d}
}

// Run confirms the upload.
func (u *ConfirmScreenshotUpload) Run(ctx context.Context, userID, fileID string) (filesport.File, error) {
	f, err := u.d.Files.Get(ctx, fileID, userID)
	if err != nil {
		return filesport.File{}, err
	}
	if f.FeatureType != enum.FileFeatureTypeSupportScreenshot {
		return filesport.File{}, model.ErrInvalidAttachment
	}
	return u.d.Files.Confirm(ctx, fileID, userID)
}
