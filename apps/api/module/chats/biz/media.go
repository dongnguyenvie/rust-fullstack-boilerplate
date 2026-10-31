package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
	filesport "api/module/files/port"
)

// ChatUploadSlot is a private presigned PUT for a chat photo or voice note.
type ChatUploadSlot struct {
	UploadID  string    `json:"uploadId" doc:"Pass to sendMessage as photoUploadId or voiceUploadId"`
	UploadURL string    `json:"uploadUrl"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// Classifier is the CHA-60 "Are you sure?" check: true when the text should get the prompt.
// It never fails (a provider error falls back to the word list).
type Classifier interface {
	IsRisky(ctx context.Context, text string) bool
}

// CreatePhotoUpload is CHA-7 step 1: a private presigned PUT for a chat photo.
func (s *Service) CreatePhotoUpload(ctx context.Context, userID, contentType string, sizeBytes int) (ChatUploadSlot, error) {
	if !contains(model.PhotoTypes, contentType) || sizeBytes < 1 || sizeBytes > model.PhotoMaxBytes {
		return ChatUploadSlot{}, model.ErrPhotoUnsupported
	}
	return s.presign(ctx, userID, "chat", contentType, sizeBytes, enum.FileFeatureTypeChatPhoto)
}

// CreateVoiceUpload is CHA-82 step 1: a private presigned PUT for a voice note (CHA-81).
func (s *Service) CreateVoiceUpload(ctx context.Context, userID, contentType string, sizeBytes int) (ChatUploadSlot, error) {
	if !contains(model.VoiceTypes, contentType) || sizeBytes < 1 || sizeBytes > model.VoiceMaxBytes {
		return ChatUploadSlot{}, model.ErrVoiceInvalid
	}
	return s.presign(ctx, userID, "voice", contentType, sizeBytes, enum.FileFeatureTypeChatVoice)
}

func (s *Service) presign(ctx context.Context, userID, name, contentType string, size int, feature enum.FileFeatureType) (ChatUploadSlot, error) {
	up, err := s.files.Presign(ctx, userID, filesport.PresignInput{
		Filename: name + "." + model.Extensions[contentType], ContentType: contentType, FileSize: size, FeatureType: feature,
	})
	if err != nil {
		return ChatUploadSlot{}, err
	}
	return ChatUploadSlot{UploadID: up.File.ID, UploadURL: up.UploadURL, ExpiresAt: up.ExpiresAt}, nil
}

// confirmFile confirms an upload of the caller (the storage size and type check) and that it is a
// chat file of feature; anything else is refusal.
func (s *Service) confirmFile(ctx context.Context, userID, uploadID string, feature enum.FileFeatureType, refusal error) (filesport.File, error) {
	f, err := s.files.Confirm(ctx, uploadID, userID)
	if err != nil || f.FeatureType != feature {
		return filesport.File{}, refusal
	}
	return f, nil
}
