package biz

import (
	"context"

	"api/internal/enum"
	photosport "api/module/photos/port"
)

// OnPhotoUploaded queues the screening of a new profile photo (MOD-1).
type OnPhotoUploaded struct{ screenings screenings }

// NewOnPhotoUploaded returns the listener.
func NewOnPhotoUploaded(store ScreeningsStore, d Deps) *OnPhotoUploaded {
	return &OnPhotoUploaded{screenings: screenings{store: store, d: d}}
}

// Run handles photos.photoUploaded.
func (u *OnPhotoUploaded) Run(ctx context.Context, e photosport.PhotoUploaded) error {
	if e.ModerationStatus != enum.PhotoModerationStatusPending {
		return nil
	}
	return u.screenings.open(ctx, media{Kind: enum.PhotoReviewKindProfile, UserID: e.UserID, Photo: e.PhotoID, Key: e.StorageKey, Bucket: e.Bucket}, enum.ModerationPriorityNormal)
}
