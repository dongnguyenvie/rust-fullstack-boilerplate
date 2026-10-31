package biz

import (
	"context"
	"errors"

	"api/component/uploadprovider"
	"api/internal/enum"
	"api/module/files/model"
)

// ConfirmUploadStore is what ConfirmUpload needs from storage.
type ConfirmUploadStore interface {
	FindOwned(ctx context.Context, id, userID string) (model.File, bool, error)
	// MarkUploaded moves PENDING to UPLOADED and reports whether this call did it.
	MarkUploaded(ctx context.Context, id, userID, etag string) (bool, error)
}

// ConfirmUpload checks that the object the client PUT matches the row, then marks it UPLOADED
// (CFS flow, step 3).
type ConfirmUpload struct {
	store ConfirmUploadStore
	d     Deps
}

// NewConfirmUpload returns the use case.
func NewConfirmUpload(store ConfirmUploadStore, d Deps) *ConfirmUpload {
	return &ConfirmUpload{store: store, d: d}
}

// Run confirms the upload; confirming twice returns the file.
func (u *ConfirmUpload) Run(ctx context.Context, id, userID string) (model.File, error) {
	f, err := owned(ctx, u.store, id, userID)
	if err != nil {
		return model.File{}, err
	}
	if f.Status == enum.FileStatusUploaded || f.Status == enum.FileStatusAttached {
		return f, nil
	}
	if f.Status != enum.FileStatusPending {
		return model.File{}, model.ErrFileUnavailable
	}
	info, err := u.d.Uploads.Head(ctx, f.StorageKey)
	if errors.Is(err, uploadprovider.ErrNotFound) {
		return model.File{}, model.ErrFileMismatch
	}
	if err != nil {
		return model.File{}, err
	}
	if info.Size != int64(f.Size) || info.ContentType != f.ContentType {
		return model.File{}, model.ErrFileMismatch
	}
	won, err := u.store.MarkUploaded(ctx, id, userID, info.ETag)
	if err != nil {
		return model.File{}, err
	}
	cur, err := owned(ctx, u.store, id, userID)
	if err != nil {
		return model.File{}, err
	}
	if !won && cur.Status != enum.FileStatusUploaded && cur.Status != enum.FileStatusAttached {
		return model.File{}, model.ErrFileUnavailable
	}
	return cur, nil
}
