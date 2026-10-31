// Package storage is the GORM implementation of the files biz store.
package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"api/internal/enum"
	"api/module/files/biz"
	"api/module/files/model"
)

// Store is the GORM store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// Create inserts a file.
func (s *Store) Create(ctx context.Context, f model.File) error {
	return s.db.WithContext(ctx).Create(&f).Error
}

func (s *Store) one(ctx context.Context, q *gorm.DB) (model.File, bool, error) {
	var f model.File
	err := q.WithContext(ctx).Take(&f).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return f, false, nil
	}
	return f, err == nil, err
}

// FindOwned finds a file of the user.
func (s *Store) FindOwned(ctx context.Context, id, userID string) (model.File, bool, error) {
	return s.one(ctx, s.db.Where("id = ? AND owner_user_id = ?", id, userID))
}

// FindByID finds a file.
func (s *Store) FindByID(ctx context.Context, id string) (model.File, bool, error) {
	return s.one(ctx, s.db.Where("id = ?", id))
}

func (s *Store) move(ctx context.Context, where string, args []any, to enum.FileStatus, extra map[string]any) (bool, error) {
	set := map[string]any{"status": to, "updated_at": time.Now().UTC()}
	for k, v := range extra {
		set[k] = v
	}
	res := s.db.WithContext(ctx).Model(&model.File{}).Where(where, args...).Updates(set)
	return res.RowsAffected > 0, res.Error
}

// MarkUploaded moves PENDING to UPLOADED.
func (s *Store) MarkUploaded(ctx context.Context, id, userID, etag string) (bool, error) {
	return s.move(ctx, "id = ? AND owner_user_id = ? AND status = ?",
		[]any{id, userID, enum.FileStatusPending}, enum.FileStatusUploaded, map[string]any{"etag": etag})
}

// Claim moves UPLOADED to ATTACHED.
func (s *Store) Claim(ctx context.Context, id, userID string) (bool, error) {
	return s.move(ctx, "id = ? AND owner_user_id = ? AND status = ?",
		[]any{id, userID, enum.FileStatusUploaded}, enum.FileStatusAttached, nil)
}

// Retire moves ATTACHED to DELETED.
func (s *Store) Retire(ctx context.Context, id string) error {
	_, err := s.move(ctx, "id = ? AND status = ?", []any{id, enum.FileStatusAttached}, enum.FileStatusDeleted, nil)
	return err
}

// RetireDeletable moves a deletable file to DELETED.
func (s *Store) RetireDeletable(ctx context.Context, id string) (bool, error) {
	return s.move(ctx, "id = ? AND status IN ?", []any{id, model.DeletableStatuses}, enum.FileStatusDeleted, nil)
}

// DeleteRetired removes a DELETED row.
func (s *Store) DeleteRetired(ctx context.Context, id string) error {
	return s.db.WithContext(ctx).Where("id = ? AND status = ?", id, enum.FileStatusDeleted).Delete(&model.File{}).Error
}

// ListOrphans lists deletable files older than cutoff.
func (s *Store) ListOrphans(ctx context.Context, cutoff time.Time, limit int) ([]model.File, error) {
	var out []model.File
	err := s.db.WithContext(ctx).Where("status IN ? AND created_at < ?", model.DeletableStatuses, cutoff).
		Order("created_at ASC").Limit(limit).Find(&out).Error
	return out, err
}
