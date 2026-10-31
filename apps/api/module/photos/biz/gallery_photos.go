package biz

import (
	"context"

	"api/module/photos/model"
)

// GalleryPhotosStore is what the gallery read of other modules needs from storage.
type GalleryPhotosStore interface {
	// GalleryPhotos are the live photos of userIDs, by user then position.
	GalleryPhotos(ctx context.Context, userIDs []string) ([]model.Photo, error)
}

// GalleryPhotos reads the galleries of many members by user id, in position order; members without
// a photo are absent. One query for the batch.
type GalleryPhotos struct {
	store GalleryPhotosStore
	urls  urls
}

// NewGalleryPhotos returns the use case.
func NewGalleryPhotos(store GalleryPhotosStore, d Deps) *GalleryPhotos {
	return &GalleryPhotos{store: store, urls: newURLs(d)}
}

// Run reads the photos of userIDs.
func (u *GalleryPhotos) Run(ctx context.Context, userIDs []string) (map[string][]Photo, error) {
	result := map[string][]Photo{}
	if len(userIDs) == 0 {
		return result, nil
	}
	rows, err := u.store.GalleryPhotos(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		p, err := u.urls.photo(ctx, r)
		if err != nil {
			return nil, err
		}
		result[r.UserID] = append(result[r.UserID], p)
	}
	return result, nil
}
