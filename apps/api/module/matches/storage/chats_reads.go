package storage

import (
	"context"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/matches/biz"
	"api/module/matches/model"
)

var _ biz.ChatsReadsStore = (*Store)(nil)

// ByIDs implements biz.ChatsReadsStore.
func (s *Store) ByIDs(ctx context.Context, matchIDs []string) ([]model.Match, error) {
	valid := make([]string, 0, len(matchIDs))
	for _, id := range matchIDs {
		if ids.Valid(id) {
			valid = append(valid, id)
		}
	}
	if len(valid) == 0 {
		return nil, nil
	}
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("id IN ?", valid).Find(&rows).Error
	return rows, err
}
