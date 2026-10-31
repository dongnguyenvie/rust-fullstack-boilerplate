package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/appconfig/model"
)

// GetOrCreateConfig reads the settings row, creating it on first read.
func (s *Store) GetOrCreateConfig(ctx context.Context) (model.AppConfig, error) {
	row := model.AppConfig{ID: model.RowID, UpdatedAt: time.Now().UTC()}
	db := dbtx.Conn(ctx, s.db)
	if err := db.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error; err != nil {
		return row, err
	}
	err := db.Where("id = ?", model.RowID).Take(&row).Error
	return row, err
}

// SaveConfig applies the changes and returns the row.
func (s *Store) SaveConfig(ctx context.Context, changes map[string]any) (model.AppConfig, error) {
	if _, err := s.GetOrCreateConfig(ctx); err != nil {
		return model.AppConfig{}, err
	}
	changes["updated_at"] = time.Now().UTC()
	db := dbtx.Conn(ctx, s.db)
	if err := db.Model(&model.AppConfig{}).Where("id = ?", model.RowID).Updates(changes).Error; err != nil {
		return model.AppConfig{}, err
	}
	var row model.AppConfig
	err := db.Where("id = ?", model.RowID).Take(&row).Error
	return row, err
}
