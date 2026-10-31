package biz

import (
	"context"

	"api/module/photos/model"
)

// FirstPhotosStore is what the first-photo read needs from storage.
type FirstPhotosStore interface {
	// FirstPhotos are the live photos at position 0 of userIDs (one query).
	FirstPhotos(ctx context.Context, userIDs []string) ([]model.Photo, error)
}

// FirstPhotos answers the first photo (position 0) of many members in one call, as read URLs keyed
// by member id; a member with an empty gallery is absent (PHO-12).
type FirstPhotos struct {
	store FirstPhotosStore
	urls  urls
}

// NewFirstPhotos returns the use case.
func NewFirstPhotos(store FirstPhotosStore, d Deps) *FirstPhotos {
	return &FirstPhotos{store: store, urls: newURLs(d)}
}

// Run reads the first photo of userIDs.
func (u *FirstPhotos) Run(ctx context.Context, userIDs []string) (map[string]string, error) {
	out := map[string]string{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.FirstPhotos(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		p, err := u.urls.photo(ctx, r)
		if err != nil {
			return nil, err
		}
		out[r.UserID] = p.URL
	}
	return out, nil
}
