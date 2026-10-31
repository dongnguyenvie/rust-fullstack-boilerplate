package biz

import (
	"context"
	"time"

	"api/module/files/model"
)

type attachStore interface {
	// Claim moves UPLOADED to ATTACHED for the owner and reports whether it did.
	Claim(ctx context.Context, id, userID string) (bool, error)
	// Retire moves ATTACHED to DELETED (the orphan cleanup removes it later).
	Retire(ctx context.Context, id string) error
	FindByID(ctx context.Context, id string) (model.File, bool, error)
}

// Get returns a file of the user.
func (s *Service) Get(ctx context.Context, id, userID string) (model.File, error) {
	return s.owned(ctx, id, userID)
}

// Attach claims a confirmed upload for a feature row. It is false when the file is not the
// user's or is not UPLOADED.
func (s *Service) Attach(ctx context.Context, id, userID string) (bool, error) {
	return s.store.Claim(ctx, id, userID)
}

// Release hands an attached file back to the orphan cleanup, which deletes the object and the row
// on its next run after 24 h counted from the upload.
func (s *Service) Release(ctx context.Context, id string) error {
	return s.store.Retire(ctx, id)
}

// ReadURL is a short-lived signed GET URL for a private object, or the public URL.
func (s *Service) ReadURL(ctx context.Context, f model.File, ttl time.Duration) (string, error) {
	if u := s.PublicURL(f); u != "" {
		return u, nil
	}
	return s.uploads.PresignGet(ctx, f.StorageKey, ttl)
}

// ReadURLByID is ReadURL for a file id; "" when the file is gone (e.g. purged with its owner).
func (s *Service) ReadURLByID(ctx context.Context, id string, ttl time.Duration) (string, error) {
	f, ok, err := s.store.FindByID(ctx, id)
	if err != nil || !ok {
		return "", err
	}
	return s.ReadURL(ctx, f, ttl)
}
