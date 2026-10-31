package biz

import (
	"context"

	"api/module/photos/model"
)

// MyVideoStore is what myVideo needs from storage.
type MyVideoStore interface {
	LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error)
}

// MyVideo is the owner's video in any moderation status, or nil (PRO-153).
type MyVideo struct {
	store MyVideoStore
	urls  urls
}

// NewMyVideo returns the use case.
func NewMyVideo(store MyVideoStore, d Deps) *MyVideo { return &MyVideo{store: store, urls: newURLs(d)} }

// Run reads the member's live video.
func (u *MyVideo) Run(ctx context.Context, userID string) (*ProfileVideo, error) {
	rows, err := u.store.LiveVideos(ctx, userID)
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	v, err := u.urls.video(ctx, rows[0])
	if err != nil {
		return nil, err
	}
	return &v, nil
}
