package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// CreateChatVoiceUpload is CHA-82 step 1: a private presigned PUT for a voice note (CHA-81: AAC
// or Opus WebM, at most 2 MB).
type CreateChatVoiceUpload struct{ d Deps }

// NewCreateChatVoiceUpload returns the use case.
func NewCreateChatVoiceUpload(_ Store, d Deps) *CreateChatVoiceUpload {
	return &CreateChatVoiceUpload{d: d}
}

// Run makes the slot; another type or size is VOICE_INVALID.
func (u *CreateChatVoiceUpload) Run(ctx context.Context, userID, contentType string, sizeBytes int) (UploadSlot, error) {
	return presign(ctx, u.d, userID, "voice", contentType, sizeBytes, model.VoiceTypes, model.VoiceMaxBytes,
		enum.FileFeatureTypeChatVoice, model.ErrVoiceInvalid)
}
