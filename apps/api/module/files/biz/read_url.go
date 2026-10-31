package biz

import (
	"context"
	"time"

	"api/module/files/model"
)

// ReadURLStore is what ReadURL needs from storage.
type ReadURLStore interface {
	FindByID(ctx context.Context, id string) (model.File, bool, error)
}

// ReadURL is a short-lived signed GET URL for a private object, or the public URL.
type ReadURL struct {
	store ReadURLStore
	d     Deps
}

// NewReadURL returns the use case.
func NewReadURL(store ReadURLStore, d Deps) *ReadURL { return &ReadURL{store: store, d: d} }

// Run is the URL of the file with the id; "" when the file is gone (e.g. purged with its owner).
func (u *ReadURL) Run(ctx context.Context, id string, ttl time.Duration) (string, error) {
	f, ok, err := u.store.FindByID(ctx, id)
	if err != nil || !ok {
		return "", err
	}
	if url := PublicURL(u.d, f); url != "" {
		return url, nil
	}
	return u.d.Uploads.PresignGet(ctx, f.StorageKey, ttl)
}
