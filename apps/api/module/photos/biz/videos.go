package biz

import (
	"context"

	"api/common/ids"
	"api/internal/enum"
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

// CreateVideoUpload is step 1 of the profile video upload (PRO-150, PRO-151).
func (s *Service) CreateVideoUpload(ctx context.Context, userID, contentType string, sizeBytes, durationMs int) (MediaUpload, error) {
	ext, err := checkVideo(contentType, sizeBytes, durationMs)
	if err != nil {
		return MediaUpload{}, err
	}
	slot, err := s.Files.Presign(ctx, userID, UploadRequest{
		Filename: "video." + ext, ContentType: contentType, Size: sizeBytes,
		FeatureType: enum.FileFeatureTypeProfileVideo,
	})
	if err != nil {
		return MediaUpload{}, err
	}
	return MediaUpload{UploadID: slot.FileID, UploadURL: slot.URL, ExpiresAt: slot.ExpiresAt}, nil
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
func (s *Service) ConfirmVideoUpload(ctx context.Context, userID string, in ConfirmVideoInput) (ProfileVideo, error) {
	existing, err := s.Store.VideoByFile(ctx, userID, in.UploadID)
	if err != nil {
		return ProfileVideo{}, err
	}
	if existing != nil {
		return s.videoDTO(ctx, *existing)
	}
	file, err := s.Files.Confirm(ctx, in.UploadID, userID)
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
	created := false
	err = s.Store.Locked(ctx, videoLock(userID), func(tx Store) error {
		again, err := tx.VideoByFile(ctx, userID, file.ID)
		if err != nil || again != nil {
			if again != nil {
				video = *again
			}
			return err
		}
		attached, err := s.Files.Attach(ctx, file.ID, userID)
		if err != nil {
			return err
		}
		if !attached {
			return model.ErrFileUnavailable
		}
		if retired, err = s.retireVideos(ctx, tx, userID); err != nil {
			return err
		}
		now := s.Clock.Now()
		video = model.ProfileVideo{
			ID: ids.New(), UserID: userID, FileID: file.ID, StorageKey: file.Key, Bucket: file.Bucket,
			ContentType: file.ContentType, SizeBytes: file.Size, DurationMs: in.DurationMs,
			Width: in.Width, Height: in.Height, ModerationStatus: enum.PhotoModerationStatusPending,
			CreatedAt: now, UpdatedAt: now,
		}
		created = true
		return tx.CreateVideo(ctx, &video)
	})
	if err != nil {
		return ProfileVideo{}, err
	}
	for _, id := range retired {
		s.releaseFile(ctx, id)
	}
	if created {
		// After the commit, as photos.photoUploaded (TODO(HF-5.18): in the transaction).
		err := s.Events.Publish(ctx, model.TopicVideoUploaded, model.VideoUploaded{
			VideoID: video.ID, UserID: userID, StorageKey: video.StorageKey, Bucket: video.Bucket,
		})
		if err != nil {
			return ProfileVideo{}, err
		}
	}
	return s.videoDTO(ctx, video)
}

// DeleteVideo removes the member's video; NOT_FOUND when there is none.
func (s *Service) DeleteVideo(ctx context.Context, userID string) error {
	var retired []string
	err := s.Store.Locked(ctx, videoLock(userID), func(tx Store) error {
		var err error
		if retired, err = s.retireVideos(ctx, tx, userID); err != nil {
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
		s.releaseFile(ctx, id)
	}
	return nil
}

// RemoveRejectedVideo takes a video still REJECTED off the profile (MOD-71, MOD-7); false when it
// is already gone.
func (s *Service) RemoveRejectedVideo(ctx context.Context, videoID string) (bool, error) {
	video, err := s.Store.RejectedVideo(ctx, videoID)
	if err != nil || video == nil {
		return false, err
	}
	removed, err := s.Store.SoftDeleteVideo(ctx, video.ID, s.Clock.Now())
	if err != nil || !removed {
		return false, err
	}
	s.releaseFile(ctx, video.FileID)
	return true, nil
}

// MyVideo is the owner's video in any moderation status, or nil (PRO-153).
func (s *Service) MyVideo(ctx context.Context, userID string) (*ProfileVideo, error) {
	rows, err := s.Store.LiveVideos(ctx, userID)
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	v, err := s.videoDTO(ctx, rows[0])
	if err != nil {
		return nil, err
	}
	return &v, nil
}

// VisibleVideos is the APPROVED video per user; users without one are absent.
func (s *Service) VisibleVideos(ctx context.Context, userIDs []string) (map[string]ProfileVideo, error) {
	result := map[string]ProfileVideo{}
	if len(userIDs) == 0 {
		return result, nil
	}
	rows, err := s.Store.VisibleVideos(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		v, err := s.videoDTO(ctx, r)
		if err != nil {
			return nil, err
		}
		result[r.UserID] = v
	}
	return result, nil
}

// retireVideos soft-deletes the member's live videos and returns their file ids for release.
func (s *Service) retireVideos(ctx context.Context, tx Store, userID string) ([]string, error) {
	current, err := tx.LiveVideos(ctx, userID)
	if err != nil {
		return nil, err
	}
	files := make([]string, 0, len(current))
	for _, v := range current {
		if _, err := tx.SoftDeleteVideo(ctx, v.ID, s.Clock.Now()); err != nil {
			return nil, err
		}
		files = append(files, v.FileID)
	}
	return files, nil
}
