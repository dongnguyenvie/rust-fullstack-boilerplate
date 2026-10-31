package biz

import (
	"context"
	"errors"

	"api/component/uploadprovider"
	"api/internal/enum"
	"api/module/files/model"
)

type confirmStore interface {
	FindOwned(ctx context.Context, id, userID string) (model.File, bool, error)
	// MarkUploaded moves PENDING to UPLOADED and reports whether this call did it.
	MarkUploaded(ctx context.Context, id, userID, etag string) (bool, error)
}

// ConfirmUpload checks that the object the client PUT matches the row, then marks it UPLOADED
// (CFS flow, step 3). Confirming twice returns the file.
func (s *Service) ConfirmUpload(ctx context.Context, id, userID string) (model.File, error) {
	f, err := s.owned(ctx, id, userID)
	if err != nil {
		return model.File{}, err
	}
	if f.Status == enum.FileStatusUploaded || f.Status == enum.FileStatusAttached {
		return f, nil
	}
	if f.Status != enum.FileStatusPending {
		return model.File{}, model.ErrFileUnavailable
	}
	info, err := s.uploads.Head(ctx, f.StorageKey)
	if errors.Is(err, uploadprovider.ErrNotFound) {
		return model.File{}, model.ErrFileMismatch
	}
	if err != nil {
		return model.File{}, err
	}
	if info.Size != int64(f.Size) || info.ContentType != f.ContentType {
		return model.File{}, model.ErrFileMismatch
	}
	won, err := s.store.MarkUploaded(ctx, id, userID, info.ETag)
	if err != nil {
		return model.File{}, err
	}
	cur, err := s.owned(ctx, id, userID)
	if err != nil {
		return model.File{}, err
	}
	if !won && cur.Status != enum.FileStatusUploaded && cur.Status != enum.FileStatusAttached {
		return model.File{}, model.ErrFileUnavailable
	}
	return cur, nil
}
