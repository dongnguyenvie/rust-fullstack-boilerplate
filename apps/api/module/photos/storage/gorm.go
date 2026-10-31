// Package storage is the GORM implementation of the photos biz Store.
package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"api/internal/enum"
	"api/module/photos/biz"
	"api/module/photos/model"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

// New returns the store.
func New(db *gorm.DB) *Store { return &Store{db: db} }

var _ biz.Store = (*Store)(nil)

func (s *Store) q(ctx context.Context) *gorm.DB { return s.db.WithContext(ctx) }

// Locked runs fn in a transaction holding pg_advisory_xact_lock(hashtext(key)).
func (s *Store) Locked(ctx context.Context, key string, fn func(tx biz.Store) error) error {
	return s.q(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtext(?))", key).Error; err != nil {
			return err
		}
		return fn(&Store{db: tx})
	})
}

func (s *Store) live(ctx context.Context) *gorm.DB {
	return s.q(ctx).Model(&model.Photo{}).Where("deleted_at IS NULL")
}

// ActivePhotos implements biz.Store.
func (s *Store) ActivePhotos(ctx context.Context, userID string) ([]model.Photo, error) {
	var rows []model.Photo
	err := s.live(ctx).Where("user_id = ?", userID).Order("position ASC").Find(&rows).Error
	return rows, err
}

// AllPhotos implements biz.Store.
func (s *Store) AllPhotos(ctx context.Context, userID string) ([]model.Photo, error) {
	var rows []model.Photo
	err := s.q(ctx).Where("user_id = ?", userID).Order("deleted_at ASC NULLS FIRST, position ASC").Find(&rows).Error
	return rows, err
}

// CountActive implements biz.Store.
func (s *Store) CountActive(ctx context.Context, userID string) (int, error) {
	var n int64
	err := s.live(ctx).Where("user_id = ?", userID).Count(&n).Error
	return int(n), err
}

// CountUsable implements biz.Store.
func (s *Store) CountUsable(ctx context.Context, userID string) (int, error) {
	var n int64
	err := s.live(ctx).Where("user_id = ? AND moderation_status <> ?", userID, enum.PhotoModerationStatusRejected).Count(&n).Error
	return int(n), err
}

// PhotoByFile implements biz.Store.
func (s *Store) PhotoByFile(ctx context.Context, userID, fileID string) (*model.Photo, error) {
	return first[model.Photo](s.q(ctx).Where("user_id = ? AND file_id = ?", userID, fileID))
}

// LivePhoto implements biz.Store.
func (s *Store) LivePhoto(ctx context.Context, userID, photoID string) (*model.Photo, error) {
	return first[model.Photo](s.live(ctx).Where("id = ? AND user_id = ?", photoID, userID))
}

// RejectedPhoto implements biz.Store.
func (s *Store) RejectedPhoto(ctx context.Context, photoID string) (*model.Photo, error) {
	return first[model.Photo](s.live(ctx).Where("id = ? AND moderation_status = ?", photoID, enum.PhotoModerationStatusRejected))
}

// VisiblePhotos implements biz.Store.
func (s *Store) VisiblePhotos(ctx context.Context, userIDs []string) ([]model.Photo, error) {
	var rows []model.Photo
	err := s.live(ctx).Where("user_id IN ? AND moderation_status = ?", userIDs, enum.PhotoModerationStatusApproved).
		Order("user_id ASC, position ASC").Find(&rows).Error
	return rows, err
}

// CreatePhoto implements biz.Store.
func (s *Store) CreatePhoto(ctx context.Context, p *model.Photo) error {
	return s.q(ctx).Create(p).Error
}

// ShiftPositions implements biz.Store.
func (s *Store) ShiftPositions(ctx context.Context, userID string, from int, at time.Time) error {
	return s.live(ctx).Where("user_id = ? AND position >= ?", userID, from).
		Updates(map[string]any{"position": gorm.Expr("position + 1"), "updated_at": at}).Error
}

// SetPosition implements biz.Store.
func (s *Store) SetPosition(ctx context.Context, photoID string, position int, at time.Time) error {
	return s.q(ctx).Model(&model.Photo{}).Where("id = ?", photoID).
		Updates(map[string]any{"position": position, "updated_at": at}).Error
}

// SoftDeletePhoto implements biz.Store.
func (s *Store) SoftDeletePhoto(ctx context.Context, photoID string, at time.Time) (bool, error) {
	res := s.live(ctx).Where("id = ?", photoID).Updates(map[string]any{"deleted_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

func (s *Store) liveVideos(ctx context.Context) *gorm.DB {
	return s.q(ctx).Model(&model.ProfileVideo{}).Where("deleted_at IS NULL")
}

// VideoByFile implements biz.Store.
func (s *Store) VideoByFile(ctx context.Context, userID, fileID string) (*model.ProfileVideo, error) {
	return first[model.ProfileVideo](s.q(ctx).Where("user_id = ? AND file_id = ?", userID, fileID))
}

// LiveVideos implements biz.Store.
func (s *Store) LiveVideos(ctx context.Context, userID string) ([]model.ProfileVideo, error) {
	var rows []model.ProfileVideo
	err := s.liveVideos(ctx).Where("user_id = ?", userID).Order("created_at DESC").Find(&rows).Error
	return rows, err
}

// RejectedVideo implements biz.Store.
func (s *Store) RejectedVideo(ctx context.Context, videoID string) (*model.ProfileVideo, error) {
	return first[model.ProfileVideo](s.liveVideos(ctx).Where("id = ? AND moderation_status = ?", videoID, enum.PhotoModerationStatusRejected))
}

// VisibleVideos implements biz.Store.
func (s *Store) VisibleVideos(ctx context.Context, userIDs []string) ([]model.ProfileVideo, error) {
	var rows []model.ProfileVideo
	err := s.liveVideos(ctx).Where("user_id IN ? AND moderation_status = ?", userIDs, enum.PhotoModerationStatusApproved).Find(&rows).Error
	return rows, err
}

// CreateVideo implements biz.Store.
func (s *Store) CreateVideo(ctx context.Context, v *model.ProfileVideo) error {
	return s.q(ctx).Create(v).Error
}

// SoftDeleteVideo implements biz.Store.
func (s *Store) SoftDeleteVideo(ctx context.Context, videoID string, at time.Time) (bool, error) {
	res := s.liveVideos(ctx).Where("id = ?", videoID).Updates(map[string]any{"deleted_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// first returns the first row of q, or nil when there is none.
func first[T any](q *gorm.DB) (*T, error) {
	var row T
	err := q.Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}
