package storage

import (
	"context"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/users/model"
)

// FindPassport implements biz.PassportStore.
func (s *Store) FindPassport(ctx context.Context, userID string) (*model.Passport, error) {
	return dbtx.First[model.Passport](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// DeletePassport implements biz.PassportStore.
func (s *Store) DeletePassport(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Delete(&model.Passport{}, "user_id = ?", userID).Error
}

// ListRecents implements biz.PassportStore.
func (s *Store) ListRecents(ctx context.Context, userID string, limit int) ([]model.PassportRecent, error) {
	var rows []model.PassportRecent
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("used_at DESC").Limit(limit).Find(&rows).Error
	return rows, err
}

// SetPassport implements biz.PassportStore.
func (s *Store) SetPassport(ctx context.Context, p model.Passport, keepRecents int) error {
	return dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
		err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"place_id", "lat", "lng", "set_at"}),
		}).Create(&p).Error
		if err != nil {
			return err
		}
		err = tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}, {Name: "place_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"used_at"}),
		}).Create(&model.PassportRecent{UserID: p.UserID, PlaceID: p.PlaceID, UsedAt: p.SetAt, CreatedAt: p.SetAt}).Error
		if err != nil {
			return err
		}
		var keep []string
		if err := tx.Model(&model.PassportRecent{}).Where("user_id = ?", p.UserID).Order("used_at DESC").
			Limit(keepRecents).Pluck("place_id", &keep).Error; err != nil {
			return err
		}
		return tx.Where("user_id = ? AND place_id NOT IN ?", p.UserID, keep).Delete(&model.PassportRecent{}).Error
	})
}

// PassportsOf implements biz.PassportStore.
func (s *Store) PassportsOf(ctx context.Context, userIDs []string) ([]model.Passport, error) {
	var rows []model.Passport
	err := dbtx.Conn(ctx, s.db).Where("user_id IN ?", userIDs).Find(&rows).Error
	return rows, err
}
