package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/profiles/model"
)

// Profile implements biz.MyProfileStore.
func (s *Store) Profile(ctx context.Context, userID string) (*model.Profile, error) {
	return dbtx.First[model.Profile](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// Profiles implements biz.PublicProfilesStore.
func (s *Store) Profiles(ctx context.Context, userIDs []string) ([]model.Profile, error) {
	var rows []model.Profile
	err := dbtx.Conn(ctx, s.db).Where("user_id IN ?", userIDs).Find(&rows).Error
	return rows, err
}

// SaveProfile inserts the row with the column defaults when it is missing, then updates cols and,
// when prompts is not nil, replaces the prompts, in one transaction.
func (s *Store) SaveProfile(ctx context.Context, userID string, cols map[string]any, prompts *[]model.ProfilePrompt, now time.Time) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		row := model.NewProfile(userID, now)
		if err := db.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error; err != nil {
			return err
		}
		if len(cols) > 0 {
			update := map[string]any{"updated_at": now}
			for k, v := range cols {
				update[k] = v
			}
			if err := db.Model(&model.Profile{}).Where("user_id = ?", userID).Updates(update).Error; err != nil {
				return err
			}
		}
		if prompts == nil {
			return nil
		}
		if err := db.Where("user_id = ?", userID).Delete(&model.ProfilePrompt{}).Error; err != nil {
			return err
		}
		if len(*prompts) == 0 {
			return nil
		}
		return db.Create(prompts).Error
	})
}
