package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/matches/biz"
	"api/module/matches/model"
)

var _ biz.PortStore = (*Store)(nil)

// EndedSince implements biz.PortStore.
func (s *Store) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]model.Match, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("(user_low_id = ? OR user_high_id = ?) AND unmatched_at > ?", userID, userID, since).
		Order("unmatched_at desc").Limit(limit).Find(&rows).Error
	return rows, err
}
