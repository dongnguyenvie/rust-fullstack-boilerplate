package biz

import (
	"context"

	"api/internal/enum"
	photosport "api/module/photos/port"
)

// OnVideoUploaded queues the screening of a new profile video (MOD-71).
type OnVideoUploaded struct{ screenings screenings }

// NewOnVideoUploaded returns the listener.
func NewOnVideoUploaded(store ScreeningsStore, d Deps) *OnVideoUploaded {
	return &OnVideoUploaded{screenings: screenings{store: store, d: d}}
}

// Run handles photos.videoUploaded.
func (u *OnVideoUploaded) Run(ctx context.Context, e photosport.VideoUploaded) error {
	return u.screenings.open(ctx, media{Kind: enum.PhotoReviewKindVideo, UserID: e.UserID, Video: e.VideoID, Key: e.StorageKey, Bucket: e.Bucket}, enum.ModerationPriorityNormal)
}
