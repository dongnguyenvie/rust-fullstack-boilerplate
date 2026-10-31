package biz

import (
	"context"
	"time"

	"api/module/moderation/model"
)

// CreateVerificationUploadStore is what the selfie slot needs from storage.
type CreateVerificationUploadStore interface {
	OwnedStore
	UpdateVerification(ctx context.Context, v *model.Verification) error
}

// SelfieSlot is the presigned PUT of the selfie.
type SelfieSlot struct {
	UploadID  string
	UploadURL string
	ExpiresAt time.Time
}

// CreateVerificationUpload presigns the selfie PUT of a STARTED request: private, JPEG / PNG /
// WebP / HEIC up to 10 MB (MOD-60).
type CreateVerificationUpload struct {
	store CreateVerificationUploadStore
	d     Deps
}

// NewCreateVerificationUpload returns the use case.
func NewCreateVerificationUpload(store CreateVerificationUploadStore, d Deps) *CreateVerificationUpload {
	return &CreateVerificationUpload{store: store, d: d}
}

// Run makes the slot and records its file on the request.
func (u *CreateVerificationUpload) Run(ctx context.Context, userID, requestID, contentType string, size int) (SelfieSlot, error) {
	v, err := owned(ctx, u.store, userID, requestID, model.VerificationStarted)
	if err != nil {
		return SelfieSlot{}, err
	}
	slot, err := u.d.Files.Presign(ctx, userID, contentType, size)
	if err != nil {
		return SelfieSlot{}, err
	}
	v.FileID = &slot.FileID
	v.UpdatedAt = u.d.Clock.Now()
	if err := u.store.UpdateVerification(ctx, v); err != nil {
		return SelfieSlot{}, err
	}
	return SelfieSlot{UploadID: slot.FileID, UploadURL: slot.URL, ExpiresAt: slot.ExpiresAt}, nil
}
