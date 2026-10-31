package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/profiles/biz"
	"api/module/profiles/model"
)

var _ biz.DiscoveryReadStore = (*Store)(nil)

// DiscoverySettings implements biz.DiscoveryReadStore.
func (s *Store) DiscoverySettings(ctx context.Context, userIDs []string) ([]model.DiscoveryPreference, error) {
	var rows []model.DiscoveryPreference
	err := dbtx.Conn(ctx, s.db).Where("user_id IN ?", userIDs).Find(&rows).Error
	return rows, err
}
