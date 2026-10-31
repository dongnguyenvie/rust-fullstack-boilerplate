package biz

import (
	"context"
	"time"

	"api/module/photos/model"
)

// checkVideo is PRO-150: type, size and the client-measured duration.
func checkVideo(contentType string, sizeBytes, durationMs int) (string, error) {
	ext, ok := model.VideoContentTypes[contentType]
	if !ok || sizeBytes < 1 || sizeBytes > model.VideoMaxBytes || durationMs < 1 || durationMs > model.VideoMaxDurationMs {
		return "", model.ErrVideoInvalid
	}
	return ext, nil
}

// videoRetireStore is what retiring the member's live videos needs.
type videoRetireStore interface {
	LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error)
	SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error)
}

// retireVideos soft-deletes the member's live videos and returns their file ids for release.
func retireVideos(ctx context.Context, store videoRetireStore, d Deps, userID string) ([]string, error) {
	current, err := store.LiveVideos(ctx, userID)
	if err != nil {
		return nil, err
	}
	files := make([]string, 0, len(current))
	for _, v := range current {
		if _, err := store.SoftDeleteVideo(ctx, v.ID, d.Clock.Now()); err != nil {
			return nil, err
		}
		files = append(files, v.FileID)
	}
	return files, nil
}
