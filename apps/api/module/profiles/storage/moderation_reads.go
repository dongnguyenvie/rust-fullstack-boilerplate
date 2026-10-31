package storage

import (
	"context"
	"time"

	"github.com/lib/pq"

	"api/common/dbtx"
	"api/module/profiles/biz"
	"api/module/profiles/model"
)

var _ biz.ModerationReadsStore = (*Store)(nil)

// SetVerified implements biz.ModerationReadsStore.
func (s *Store) SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Profile{}).Where("user_id = ?", userID).
		Updates(map[string]any{"verified_at": at, "verified_photo_ids": pq.StringArray(photoIDs), "updated_at": at}).Error
}

// ClearColumn implements biz.ModerationReadsStore.
func (s *Store) ClearColumn(ctx context.Context, userID, column string) (*string, error) {
	var old []*string
	if err := dbtx.Conn(ctx, s.db).Model(&model.Profile{}).Where("user_id = ?", userID).Pluck(column, &old).Error; err != nil {
		return nil, err
	}
	if len(old) == 0 {
		return nil, nil
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.Profile{}).Where("user_id = ?", userID).Update(column, nil).Error
	return old[0], err
}

// DeletePrompts implements biz.ModerationReadsStore.
func (s *Store) DeletePrompts(ctx context.Context, userID string) ([]model.ProfilePrompt, error) {
	var rows []model.ProfilePrompt
	if err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("position ASC").Find(&rows).Error; err != nil {
		return nil, err
	}
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.ProfilePrompt{}).Error
	return rows, err
}
