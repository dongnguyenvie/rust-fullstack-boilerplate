package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/photos/model"
)

func (s *Store) liveVideos(ctx context.Context) *gorm.DB {
	return dbtx.Conn(ctx, s.db).Model(&model.ProfileVideo{}).Where("deleted_at IS NULL")
}

// VideoByFile implements biz.ConfirmVideoUploadStore.
func (s *Store) VideoByFile(ctx context.Context, userID, fileID string) (*model.ProfileVideo, error) {
	return dbtx.First[model.ProfileVideo](dbtx.Conn(ctx, s.db).Where("user_id = ? AND file_id = ?", userID, fileID))
}

// LiveVideos implements biz.MyVideoStore.
func (s *Store) LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error) {
	var rows []model.ProfileVideo
	err := s.liveVideos(ctx).Where("user_id = ?", userID).Order("created_at DESC").Find(&rows).Error
	return rows, err
}

// RejectedVideo implements biz.RemoveRejectedVideoStore.
func (s *Store) RejectedVideo(ctx context.Context, videoID string) (*model.ProfileVideo, error) {
	return dbtx.First[model.ProfileVideo](s.liveVideos(ctx).Where("id = ? AND moderation_status = ?", videoID, enum.PhotoModerationStatusRejected))
}

// VisibleVideos implements biz.VisibleVideosStore.
func (s *Store) VisibleVideos(ctx context.Context, userIDs []string) ([]model.ProfileVideo, error) {
	var rows []model.ProfileVideo
	err := s.liveVideos(ctx).Where("user_id IN ? AND moderation_status = ?", userIDs, enum.PhotoModerationStatusApproved).Find(&rows).Error
	return rows, err
}

// CreateVideo implements biz.ConfirmVideoUploadStore.
func (s *Store) CreateVideo(ctx context.Context, v *model.ProfileVideo) error {
	return dbtx.Conn(ctx, s.db).Create(v).Error
}

// SoftDeleteVideo implements biz.DeleteVideoStore.
func (s *Store) SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error) {
	res := s.liveVideos(ctx).Where("id = ?", videoID).Updates(map[string]any{"deleted_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}
