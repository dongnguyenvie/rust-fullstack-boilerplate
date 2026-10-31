// Package storage is the GORM implementation of the support biz store.
package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/support/biz"
	"api/module/support/model"
)

// Store is the GORM store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// Create inserts a request.
func (s *Store) Create(ctx context.Context, r model.Request) error {
	return dbtx.Conn(ctx, s.db).Create(&r).Error
}

// Find finds a request.
func (s *Store) Find(ctx context.Context, id string) (model.Request, bool, error) {
	var r model.Request
	err := dbtx.Conn(ctx, s.db).Where("id = ?", id).Take(&r).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return r, false, nil
	}
	return r, err == nil, err
}

func (s *Store) filtered(ctx context.Context, f biz.ListFilter) *gorm.DB {
	q := dbtx.Conn(ctx, s.db).Model(&model.Request{})
	if f.Status != "" {
		q = q.Where("status = ?", f.Status)
	}
	if f.Category != "" {
		q = q.Where("category = ?", f.Category)
	}
	return q
}

// ListGroup returns requests of a group (SAFETY, or everything else) after an id, oldest first.
func (s *Store) ListGroup(ctx context.Context, f biz.ListFilter, group int, afterID string, limit int) ([]model.Request, error) {
	q := s.filtered(ctx, f)
	if group == biz.GroupSafety {
		q = q.Where("category = ?", enum.SupportCategorySafety)
	} else {
		q = q.Where("category <> ?", enum.SupportCategorySafety)
	}
	if afterID != "" {
		q = q.Where("id > ?", afterID)
	}
	var out []model.Request
	err := q.Order("id ASC").Limit(limit).Find(&out).Error
	return out, err
}

// Count counts the requests matching the filter.
func (s *Store) Count(ctx context.Context, f biz.ListFilter) (int, error) {
	var n int64
	err := s.filtered(ctx, f).Count(&n).Error
	return int(n), err
}

// Close moves an OPEN request to CLOSED; a note, when given, replaces admin_note.
func (s *Store) Close(ctx context.Context, id, actorID string, note *string) (bool, error) {
	set := map[string]any{"status": enum.SupportRequestStatusClosed, "closed_by_id": actorID, "closed_at": time.Now().UTC()}
	if note != nil {
		set["admin_note"] = *note
	}
	res := dbtx.Conn(ctx, s.db).Model(&model.Request{}).
		Where("id = ? AND status = ?", id, enum.SupportRequestStatusOpen).Updates(set)
	return res.RowsAffected > 0, res.Error
}

// Members reads the account email and first name of signed-in requesters.
func (s *Store) Members(ctx context.Context, userIDs []string) (map[string]model.Member, error) {
	type user struct {
		ID        string
		Email     *string
		FirstName *string
	}
	var rows []user
	err := dbtx.Conn(ctx, s.db).Table("users").Select("id, email, first_name").Where("id IN ?", userIDs).Find(&rows).Error
	out := make(map[string]model.Member, len(rows))
	for _, u := range rows {
		out[u.ID] = model.Member{Email: u.Email, FirstName: u.FirstName}
	}
	return out, err
}
