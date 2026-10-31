package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/photos/biz"
	"api/module/photos/model"
)

var _ biz.ModerationReadsStore = (*Store)(nil)

// mediaOfPhotos maps photo rows to biz.ModerationMedia.
func mediaOfPhotos(rows []model.Photo) []biz.ModerationMedia {
	out := make([]biz.ModerationMedia, len(rows))
	for i, p := range rows {
		out[i] = biz.ModerationMedia{ID: p.ID, UserID: p.UserID, StorageKey: p.StorageKey, Bucket: p.Bucket, Position: p.Position}
	}
	return out
}

func mediaOfVideos(rows []model.ProfileVideo) []biz.ModerationMedia {
	out := make([]biz.ModerationMedia, len(rows))
	for i, v := range rows {
		out[i] = biz.ModerationMedia{ID: v.ID, UserID: v.UserID, StorageKey: v.StorageKey, Bucket: v.Bucket, Video: true}
	}
	return out
}

// liveOf is the live photos, or the live videos when video.
func (s *Store) liveOf(ctx context.Context, video bool) *gorm.DB {
	if video {
		return s.liveVideos(ctx)
	}
	return s.live(ctx)
}

// PendingMedia implements biz.ModerationReadsStore.
func (s *Store) PendingMedia(ctx context.Context, video bool, before time.Time, afterID string, limit int) ([]biz.ModerationMedia, error) {
	q := s.liveOf(ctx, video).Where("moderation_status = ? AND created_at < ?", string(enum.PhotoModerationStatusPending), before)
	if afterID != "" {
		q = q.Where("id > ?", afterID)
	}
	q = q.Order("id ASC").Limit(limit)
	if video {
		var rows []model.ProfileVideo
		err := q.Find(&rows).Error
		return mediaOfVideos(rows), err
	}
	var rows []model.Photo
	err := q.Find(&rows).Error
	return mediaOfPhotos(rows), err
}

// ApprovedMedia implements biz.ModerationReadsStore.
func (s *Store) ApprovedMedia(ctx context.Context, userID string) ([]biz.ModerationMedia, error) {
	approved := string(enum.PhotoModerationStatusApproved)
	var photos []model.Photo
	if err := s.live(ctx).Where("user_id = ? AND moderation_status = ?", userID, approved).Find(&photos).Error; err != nil {
		return nil, err
	}
	var videos []model.ProfileVideo
	if err := s.liveVideos(ctx).Where("user_id = ? AND moderation_status = ?", userID, approved).Find(&videos).Error; err != nil {
		return nil, err
	}
	return append(mediaOfPhotos(photos), mediaOfVideos(videos)...), nil
}

// ApprovedPhotosByID implements biz.ModerationReadsStore.
func (s *Store) ApprovedPhotosByID(ctx context.Context, ids []string) ([]biz.ModerationMedia, error) {
	var rows []model.Photo
	err := s.live(ctx).Where("id IN ? AND moderation_status = ?", ids, string(enum.PhotoModerationStatusApproved)).Order("position ASC").Find(&rows).Error
	return mediaOfPhotos(rows), err
}

// ApprovedPhotosOf implements biz.ModerationReadsStore.
func (s *Store) ApprovedPhotosOf(ctx context.Context, userID string) ([]biz.ModerationMedia, error) {
	var rows []model.Photo
	err := s.live(ctx).Where("user_id = ? AND moderation_status = ?", userID, string(enum.PhotoModerationStatusApproved)).Order("position ASC").Find(&rows).Error
	return mediaOfPhotos(rows), err
}

// IsMainPhoto implements biz.ModerationReadsStore.
func (s *Store) IsMainPhoto(ctx context.Context, photoID string) (bool, error) {
	var n int64
	err := s.live(ctx).Where("id = ? AND position = 0", photoID).Count(&n).Error
	return n > 0, err
}

// SetModerationStatus implements biz.ModerationReadsStore.
func (s *Store) SetModerationStatus(ctx context.Context, id string, video bool, status enum.PhotoModerationStatus, reason *string, at time.Time) (string, error) {
	all := dbtx.Conn(ctx, s.db).Model(&model.Photo{})
	if video {
		all = dbtx.Conn(ctx, s.db).Model(&model.ProfileVideo{})
	}
	var prev []string
	if err := all.Where("id = ?", id).Pluck("moderation_status", &prev).Error; err != nil {
		return "", err
	}
	err := s.liveOf(ctx, video).Where("id = ?", id).
		Updates(map[string]any{"moderation_status": string(status), "rejection_reason": reason, "moderated_at": at, "updated_at": at}).Error
	if len(prev) == 0 {
		return "", err
	}
	return prev[0], err
}

// RewriteOriginal implements biz.ModerationReadsStore.
func (s *Store) RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Photo{}).Where("id = ? AND storage_key = ?", photoID, key).
		Updates(map[string]any{"content_type": contentType, "size_bytes": size, "width": width, "height": height}).Error
}
