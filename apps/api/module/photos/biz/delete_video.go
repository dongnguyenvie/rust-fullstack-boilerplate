package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// DeleteVideoStore is what deleteVideo needs from storage.
type DeleteVideoStore interface {
	TxStore
	LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error)
	SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error)
}

// DeleteVideo removes the member's video; NOT_FOUND when there is none.
type DeleteVideo struct {
	store DeleteVideoStore
	d     Deps
}

// NewDeleteVideo returns the use case.
func NewDeleteVideo(store DeleteVideoStore, d Deps) *DeleteVideo {
	return &DeleteVideo{store: store, d: d}
}

// Run retires the member's live videos and hands their files to the cleanup.
func (u *DeleteVideo) Run(ctx context.Context, userID string) error {
	var retired []string
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, videoLock(userID)); err != nil {
			return err
		}
		var err error
		if retired, err = retireVideos(ctx, u.store, u.d, userID); err != nil {
			return err
		}
		if len(retired) == 0 {
			return model.ErrNotFound
		}
		return nil
	})
	if err != nil {
		return err
	}
	for _, id := range retired {
		releaseFile(ctx, u.d, id)
	}
	return nil
}
