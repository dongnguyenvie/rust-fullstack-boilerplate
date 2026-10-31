package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/notifications/model"
)

// GetPreferences reads the member's row.
func (s *Store) GetPreferences(ctx context.Context, userID string) (model.Preferences, bool, error) {
	p, err := dbtx.First[model.Preferences](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
	if err != nil || p == nil {
		return model.Preferences{}, false, err
	}
	return *p, true, nil
}

// SavePreferences upserts the row with the changed toggles.
func (s *Store) SavePreferences(ctx context.Context, userID string, changes map[string]any) (model.Preferences, error) {
	now := time.Now().UTC()
	row := model.DefaultPreferences(userID)
	row.UpdatedAt, row.CreatedAt = now, now
	if v, ok := changes["new_match"].(bool); ok {
		row.NewMatch = v
	}
	if v, ok := changes["new_message"].(bool); ok {
		row.NewMessage = v
	}
	if v, ok := changes["super_like"].(bool); ok {
		row.SuperLike = v
	}
	if v, ok := changes["account_updates"].(bool); ok {
		row.AccountUpdates = v
	}
	set := map[string]any{"updated_at": now}
	for k, v := range changes {
		set[k] = v
	}
	if err := dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "user_id"}}, DoUpdates: clause.Assignments(set)}).Create(&row).Error; err != nil {
		return row, err
	}
	out, _, err := s.GetPreferences(ctx, userID)
	return out, err
}

// DeletePreferences removes the member's row.
func (s *Store) DeletePreferences(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.Preferences{}).Error
}
