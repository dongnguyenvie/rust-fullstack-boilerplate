package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/discovery/model"
)

// ReplaceTopPicks implements biz.TopPicksMakerStore: the old set and the new one in one
// transaction.
func (s *Store) ReplaceTopPicks(ctx context.Context, viewerID string, picks []model.TopPick) error {
	return dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		if err := dbtx.Conn(ctx, s.db).Where("viewer_id = ?", viewerID).Delete(&model.TopPick{}).Error; err != nil {
			return err
		}
		if len(picks) == 0 {
			return nil
		}
		return dbtx.Conn(ctx, s.db).Create(&picks).Error
	})
}

// DeleteExpiredTopPicks implements biz.RunTopPicksStore.
func (s *Store) DeleteExpiredTopPicks(ctx context.Context, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Where("expires_at < ?", now).Delete(&model.TopPick{}).Error
}

// LiveTopPicks implements biz.TopPicksStore.
func (s *Store) LiveTopPicks(ctx context.Context, viewerID string, now time.Time) ([]model.TopPick, error) {
	var rows []model.TopPick
	err := dbtx.Conn(ctx, s.db).Where("viewer_id = ? AND expires_at > ?", viewerID, now).Order("rank asc").Find(&rows).Error
	return rows, err
}

// PurgeTopPicks implements biz.OnUserPurgedStore.
func (s *Store) PurgeTopPicks(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("viewer_id = ? OR candidate_id = ?", userID, userID).Delete(&model.TopPick{}).Error
}
