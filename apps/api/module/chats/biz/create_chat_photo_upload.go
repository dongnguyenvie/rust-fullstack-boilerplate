package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// CreateChatPhotoUpload is CHA-7 step 1: a private presigned PUT for a chat photo (JPEG, PNG,
// HEIC, at most 10 MB).
type CreateChatPhotoUpload struct{ d Deps }

// NewCreateChatPhotoUpload returns the use case.
func NewCreateChatPhotoUpload(_ Store, d Deps) *CreateChatPhotoUpload {
	return &CreateChatPhotoUpload{d: d}
}

// Run makes the slot; another type or size is PHOTO_UNSUPPORTED.
func (u *CreateChatPhotoUpload) Run(ctx context.Context, userID, contentType string, sizeBytes int) (UploadSlot, error) {
	return presign(ctx, u.d, userID, "chat", contentType, sizeBytes, model.PhotoTypes, model.PhotoMaxBytes,
		enum.FileFeatureTypeChatPhoto, model.ErrPhotoUnsupported)
}
