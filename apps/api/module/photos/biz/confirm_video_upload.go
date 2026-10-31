package biz

import (
	"context"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/photos/model"
)

// ConfirmVideoUploadStore is what step 2 of the video upload needs from storage.
type ConfirmVideoUploadStore interface {
	TxStore
	VideoByFile(ctx context.Context, userID, fileID string) (*model.ProfileVideo, error)
	LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error)
	SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error)
	CreateVideo(ctx context.Context, v *model.ProfileVideo) error
}

// ConfirmVideoInput is step 2 of the video upload.
type ConfirmVideoInput struct {
	UploadID   string
	DurationMs int
	Width      int
	Height     int
}

// ConfirmVideoUpload creates the video PENDING and replaces the previous one at once. Idempotent;
// a new video is handed to moderation (MOD-71).
type ConfirmVideoUpload struct {
	store ConfirmVideoUploadStore
	d     Deps
	urls  urls
}

// NewConfirmVideoUpload returns the use case.
func NewConfirmVideoUpload(store ConfirmVideoUploadStore, d Deps) *ConfirmVideoUpload {
	return &ConfirmVideoUpload{store: store, d: d, urls: newURLs(d)}
}

// Run confirms the upload and stores the video; videos.videoUploaded commits with the row.
func (u *ConfirmVideoUpload) Run(ctx context.Context, userID string, in ConfirmVideoInput) (ProfileVideo, error) {
	existing, err := u.store.VideoByFile(ctx, userID, in.UploadID)
	if err != nil {
		return ProfileVideo{}, err
	}
	if existing != nil {
		return u.urls.video(ctx, *existing)
	}
	file, err := u.d.Files.Confirm(ctx, in.UploadID, userID)
	if err != nil {
		return ProfileVideo{}, err
	}
	if file.FeatureType != enum.FileFeatureTypeProfileVideo {
		return ProfileVideo{}, model.ErrVideoInvalid
	}
	if _, err := checkVideo(file.ContentType, file.Size, in.DurationMs); err != nil {
		return ProfileVideo{}, err
	}

	var video model.ProfileVideo
	var retired []string
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Lock(ctx, videoLock(userID)); err != nil {
			return err
		}
		again, err := u.store.VideoByFile(ctx, userID, file.ID)
		if err != nil || again != nil {
			if again != nil {
				video = *again
			}
			return err
		}
		attached, err := u.d.Files.Attach(ctx, file.ID, userID)
		if err != nil {
			return err
		}
		if !attached {
			return model.ErrFileUnavailable
		}
		if retired, err = retireVideos(ctx, u.store, u.d, userID); err != nil {
			return err
		}
		now := u.d.Clock.Now()
		video = model.ProfileVideo{
			ID: ids.New(), UserID: userID, FileID: file.ID, StorageKey: file.Key, Bucket: file.Bucket,
			ContentType: file.ContentType, SizeBytes: file.Size, DurationMs: in.DurationMs,
			Width: in.Width, Height: in.Height, ModerationStatus: enum.PhotoModerationStatusPending,
			CreatedAt: now, UpdatedAt: now,
		}
		if err := u.store.CreateVideo(ctx, &video); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicVideoUploaded, model.VideoUploaded{
			VideoID: video.ID, UserID: userID, StorageKey: video.StorageKey, Bucket: video.Bucket,
		})
	})
	if err != nil {
		return ProfileVideo{}, err
	}
	for _, id := range retired {
		releaseFile(ctx, u.d, id)
	}
	return u.urls.video(ctx, video)
}
