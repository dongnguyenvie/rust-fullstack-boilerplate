package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/safety/model"
)

// IndexWatermark is the latest change stamp indexed with the pepper version, zero when none.
func (s *Store) IndexWatermark(ctx context.Context, version string) (time.Time, error) {
	var t *time.Time
	err := dbtx.Conn(ctx, s.db).Model(&model.ContactIndexState{}).Select("max(indexed_at)").Where("pepper_version = ?", version).Scan(&t).Error
	if t == nil {
		return time.Unix(0, 0), err
	}
	return *t, err
}

// IndexState is the member's index state, nil when never indexed.
func (s *Store) IndexState(ctx context.Context, userID string) (*model.ContactIndexState, error) {
	return dbtx.First[model.ContactIndexState](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// ReplaceIdentityHashes replaces the member's hashes and index state in one transaction.
func (s *Store) ReplaceIdentityHashes(ctx context.Context, userID string, rows []model.ContactIdentityHash, state model.ContactIndexState) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		if err := db.Where("user_id = ?", userID).Delete(&model.ContactIdentityHash{}).Error; err != nil {
			return err
		}
		if len(rows) > 0 {
			if err := db.Clauses(clause.OnConflict{DoNothing: true}).Create(&rows).Error; err != nil {
				return err
			}
		}
		return db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"pepper_version", "indexed_at"}),
		}).Create(&state).Error
	})
}

// DeleteContactIndex deletes the member's hashes and index state.
func (s *Store) DeleteContactIndex(ctx context.Context, userID string) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		if err := db.Where("user_id = ?", userID).Delete(&model.ContactIdentityHash{}).Error; err != nil {
			return err
		}
		return db.Where("user_id = ?", userID).Delete(&model.ContactIndexState{}).Error
	})
}
