package storage

import (
	"context"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/matches/biz"
	"api/module/matches/model"
)

var _ biz.SwipesReadsStore = (*Store)(nil)

// WithPartners implements biz.SwipesReadsStore.
func (s *Store) WithPartners(ctx context.Context, viewerID string, others []string) ([]model.Match, error) {
	valid := make([]string, 0, len(others))
	for _, id := range others {
		if ids.Valid(id) {
			valid = append(valid, id)
		}
	}
	if len(valid) == 0 || !ids.Valid(viewerID) {
		return nil, nil
	}
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).
		Where("(user_low_id = ? AND user_high_id IN ?) OR (user_high_id = ? AND user_low_id IN ?)", viewerID, valid, viewerID, valid).
		Find(&rows).Error
	return rows, err
}
