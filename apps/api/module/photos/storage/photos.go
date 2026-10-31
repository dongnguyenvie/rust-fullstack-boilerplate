package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/photos/model"
)

func (s *Store) live(ctx context.Context) *gorm.DB {
	return dbtx.Conn(ctx, s.db).Model(&model.Photo{}).Where("deleted_at IS NULL")
}

// ActivePhotos implements biz.MyPhotosStore.
func (s *Store) ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error) {
	var rows []model.Photo
	err := s.live(ctx).Where("user_id = ?", userID).Order("position ASC").Find(&rows).Error
	return rows, err
}

// AllPhotos implements biz.AdminPhotosStore.
func (s *Store) AllPhotos(ctx context.Context, userID string) ([]model.Photo, error) {
	var rows []model.Photo
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("deleted_at ASC NULLS FIRST, position ASC").Find(&rows).Error
	return rows, err
}

// CountActive implements biz.PhotoCountsStore.
func (s *Store) CountActive(ctx context.Context, userID string) (int, error) {
	var n int64
	err := s.live(ctx).Where("user_id = ?", userID).Count(&n).Error
	return int(n), err
}

// CountUsable implements biz.PhotoCountsStore.
func (s *Store) CountUsable(ctx context.Context, userID string) (int, error) {
	var n int64
	err := s.live(ctx).Where("user_id = ? AND moderation_status <> ?", userID, enum.PhotoModerationStatusRejected).Count(&n).Error
	return int(n), err
}

// PhotoByFile implements biz.ConfirmPhotoUploadStore.
func (s *Store) PhotoByFile(ctx context.Context, userID, fileID string) (*model.Photo, error) {
	return dbtx.First[model.Photo](dbtx.Conn(ctx, s.db).Where("user_id = ? AND file_id = ?", userID, fileID))
}

// LivePhoto implements biz.DeletePhotoStore.
func (s *Store) LivePhoto(ctx context.Context, userID, photoID string) (*model.Photo, error) {
	return dbtx.First[model.Photo](s.live(ctx).Where("id = ? AND user_id = ?", photoID, userID))
}

// RejectedPhoto implements biz.RemoveRejectedStore.
func (s *Store) RejectedPhoto(ctx context.Context, photoID string) (*model.Photo, error) {
	return dbtx.First[model.Photo](s.live(ctx).Where("id = ? AND moderation_status = ?", photoID, enum.PhotoModerationStatusRejected))
}

// VisiblePhotos implements biz.VisiblePhotosStore.
func (s *Store) VisiblePhotos(ctx context.Context, userIDs []string) ([]model.Photo, error) {
	var rows []model.Photo
	err := s.live(ctx).Where("user_id IN ? AND moderation_status = ?", userIDs, enum.PhotoModerationStatusApproved).
		Order("user_id ASC, position ASC").Find(&rows).Error
	return rows, err
}

// CreatePhoto implements biz.ConfirmPhotoUploadStore.
func (s *Store) CreatePhoto(ctx context.Context, p *model.Photo) error {
	return dbtx.Conn(ctx, s.db).Create(p).Error
}

// ShiftPositions implements biz.ConfirmPhotoUploadStore.
func (s *Store) ShiftPositions(ctx context.Context, userID string, from int, at time.Time) error {
	return s.live(ctx).Where("user_id = ? AND position >= ?", userID, from).
		Updates(map[string]any{"position": gorm.Expr("position + 1"), "updated_at": at}).Error
}

// SetPosition implements biz.CompactPositionsStore.
func (s *Store) SetPosition(ctx context.Context, photoID string, position int, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Photo{}).Where("id = ?", photoID).
		Updates(map[string]any{"position": position, "updated_at": at}).Error
}

// SoftDeletePhoto implements biz.DeletePhotoStore.
func (s *Store) SoftDeletePhoto(ctx context.Context, photoID string, at time.Time) (bool, error) {
	res := s.live(ctx).Where("id = ?", photoID).Updates(map[string]any{"deleted_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}
