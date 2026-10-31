package biz

import (
	"context"

	"api/module/photos/model"
)

// VisiblePhotosStore is what the visible photos need from storage.
type VisiblePhotosStore interface {
	// VisiblePhotos are the APPROVED live photos of userIDs, by user then position.
	VisiblePhotos(ctx context.Context, userIDs []string) ([]model.Photo, error)
}

// VisiblePhotos is what other members may see (PRO-25, MOD-2): APPROVED photos only, in position
// order, by user id; members without one are absent. One query for the batch.
type VisiblePhotos struct {
	store VisiblePhotosStore
	urls  urls
}

// NewVisiblePhotos returns the use case.
func NewVisiblePhotos(store VisiblePhotosStore, d Deps) *VisiblePhotos {
	return &VisiblePhotos{store: store, urls: newURLs(d)}
}

// Run reads the photos of userIDs.
func (u *VisiblePhotos) Run(ctx context.Context, userIDs []string) (map[string][]Photo, error) {
	result := map[string][]Photo{}
	if len(userIDs) == 0 {
		return result, nil
	}
	rows, err := u.store.VisiblePhotos(ctx, userIDs)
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
