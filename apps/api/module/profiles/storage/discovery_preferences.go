package storage

import (
	"context"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/profiles/model"
)

// Discovery implements biz.MyDiscoverySettingsStore.
func (s *Store) Discovery(ctx context.Context, userID string) (*model.DiscoveryPreference, error) {
	return dbtx.First[model.DiscoveryPreference](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// SaveDiscovery implements biz.UpdateDiscoverySettingsStore.
func (s *Store) SaveDiscovery(ctx context.Context, p model.DiscoveryPreference) error {
	return dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"max_distance_km", "age_min", "age_max", "widen_when_empty", "updated_at"}),
	}).Create(&p).Error
}

// EnsureDiscovery implements biz.OnOnboardedStore.
func (s *Store) EnsureDiscovery(ctx context.Context, p model.DiscoveryPreference) error {
	return dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{DoNothing: true}).Create(&p).Error
}
