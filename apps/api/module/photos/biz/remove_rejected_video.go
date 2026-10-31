package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// RemoveRejectedVideoStore is what removing a rejected video needs from storage.
type RemoveRejectedVideoStore interface {
	RejectedVideo(ctx context.Context, videoID string) (*model.ProfileVideo, error)
	SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error)
}

// RemoveRejectedVideo takes a video still REJECTED off the profile (MOD-71, MOD-7).
type RemoveRejectedVideo struct {
	store RemoveRejectedVideoStore
	d     Deps
}

// NewRemoveRejectedVideo returns the use case.
func NewRemoveRejectedVideo(store RemoveRejectedVideoStore, d Deps) *RemoveRejectedVideo {
	return &RemoveRejectedVideo{store: store, d: d}
}

// Run removes videoID; false when it is already gone.
func (u *RemoveRejectedVideo) Run(ctx context.Context, videoID string) (bool, error) {
	video, err := u.store.RejectedVideo(ctx, videoID)
	if err != nil || video == nil {
		return false, err
	}
	removed, err := u.store.SoftDeleteVideo(ctx, video.ID, u.d.Clock.Now())
	if err != nil || !removed {
		return false, err
	}
	releaseFile(ctx, u.d, video.FileID)
	return true, nil
}
