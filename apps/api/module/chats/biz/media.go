package biz

import (
	"context"
	"slices"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
	filesport "api/module/files/port"
)

// Files is the private media of chat photos and voice notes (files module).
type Files interface {
	// Presign makes a private upload slot for the user.
	Presign(ctx context.Context, userID string, in filesport.PresignInput) (filesport.Upload, error)
	// Confirm confirms an upload of the user (the storage size and type check).
	Confirm(ctx context.Context, id, userID string) (filesport.File, error)
	// Attach claims a confirmed upload of the user; false when it is not theirs or not UPLOADED.
	Attach(ctx context.Context, id, userID string) (bool, error)
	// Release hands an attached file back to the orphan cleanup.
	Release(ctx context.Context, id string) error
	// ReadURL is a signed GET URL valid for ttl; "" when the file no longer exists.
	ReadURL(ctx context.Context, id string, ttl time.Duration) (string, error)
}

// UploadSlot is a private presigned PUT for a chat photo or voice note.
type UploadSlot struct {
	UploadID  string
	UploadURL string
	ExpiresAt time.Time
}

// mediaURL signs a private chat file for a few minutes; only members reach a message (CHA-2).
func mediaURL(ctx context.Context, d Deps, fileID *string) *string {
	if fileID == nil {
		return nil
	}
	u, err := d.Files.ReadURL(ctx, *fileID, model.MediaURLTTL)
	if err != nil {
		d.Log.WarnContext(ctx, "chats: signing a media URL failed", "file", *fileID, "err", err)
		return nil
	}
	if u == "" {
		return nil
	}
	return &u
}

// presign is step 1 of a chat photo (CHA-7) or voice note (CHA-82): a private presigned PUT of a
// content type among types, at most maxBytes; anything else is refusal.
func presign(ctx context.Context, d Deps, userID, name, contentType string, size int, types []string, maxBytes int, feature enum.FileFeatureType, refusal error) (UploadSlot, error) {
	if !slices.Contains(types, contentType) || size < 1 || size > maxBytes {
		return UploadSlot{}, refusal
	}
	up, err := d.Files.Presign(ctx, userID, filesport.PresignInput{
		Filename: name + "." + model.Extensions[contentType], ContentType: contentType, FileSize: size, FeatureType: feature,
	})
	if err != nil {
		return UploadSlot{}, err
	}
	return UploadSlot{UploadID: up.File.ID, UploadURL: up.UploadURL, ExpiresAt: up.ExpiresAt}, nil
}

// attachFile confirms the caller's upload, checks it is a chat file of feature and claims it for
// the message; anything else is refusal.
func attachFile(ctx context.Context, d Deps, userID, uploadID string, feature enum.FileFeatureType, refusal error) (filesport.File, error) {
	f, err := d.Files.Confirm(ctx, uploadID, userID)
	if err != nil || f.FeatureType != feature {
		return filesport.File{}, refusal
	}
	ok, err := d.Files.Attach(ctx, f.ID, userID)
	if err != nil {
		return filesport.File{}, err
	}
	if !ok {
		return filesport.File{}, refusal
	}
	return f, nil
}
