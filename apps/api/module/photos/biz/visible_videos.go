package biz

import (
	"context"

	"api/module/photos/model"
)

// VisibleVideosStore is what the visible videos need from storage.
type VisibleVideosStore interface {
	VisibleVideos(ctx context.Context, userIDs []string) ([]model.ProfileVideo, error)
}

// VisibleVideos is the APPROVED video per user (PRO-153); users without one are absent.
type VisibleVideos struct {
	store VisibleVideosStore
	urls  urls
}

// NewVisibleVideos returns the use case.
func NewVisibleVideos(store VisibleVideosStore, d Deps) *VisibleVideos {
	return &VisibleVideos{store: store, urls: newURLs(d)}
}

// Run reads the videos of userIDs.
func (u *VisibleVideos) Run(ctx context.Context, userIDs []string) (map[string]ProfileVideo, error) {
	result := map[string]ProfileVideo{}
	if len(userIDs) == 0 {
		return result, nil
	}
	rows, err := u.store.VisibleVideos(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		v, err := u.urls.video(ctx, r)
		if err != nil {
			return nil, err
		}
		result[r.UserID] = v
	}
	return result, nil
}
