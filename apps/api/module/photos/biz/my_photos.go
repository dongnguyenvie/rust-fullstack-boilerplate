package biz

import (
	"context"

	"api/module/photos/model"
)

// MyPhotosStore is what myPhotos needs from storage.
type MyPhotosStore interface {
	ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error)
}

// MyPhotos are all of the owner's photos, every moderation status, in order (PRO-25).
type MyPhotos struct {
	store MyPhotosStore
	urls  urls
}

// NewMyPhotos returns the use case.
func NewMyPhotos(store MyPhotosStore, d Deps) *MyPhotos {
	return &MyPhotos{store: store, urls: newURLs(d)}
}

// Run lists the member's live photos.
func (u *MyPhotos) Run(ctx context.Context, userID string) ([]Photo, error) {
	rows, err := u.store.ActivePhotos(ctx, userID)
	if err != nil {
		return nil, err
	}
	return u.urls.photos(ctx, rows)
}
