package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/safety/model"
)

// CreateConfirmation inserts a "Send anyway" row.
func (s *Store) CreateConfirmation(ctx context.Context, c *model.OffensiveSendConfirmation) error {
	return dbtx.Conn(ctx, s.db).Create(c).Error
}

// CountConfirmations counts the member's rows after since.
func (s *Store) CountConfirmations(ctx context.Context, userID string, since time.Time) (int, error) {
	return count(dbtx.Conn(ctx, s.db).Model(&model.OffensiveSendConfirmation{}).Where("user_id = ? AND created_at > ?", userID, since))
}

// DeleteConfirmationsBefore deletes rows older than before.
func (s *Store) DeleteConfirmationsBefore(ctx context.Context, before time.Time) error {
	return dbtx.Conn(ctx, s.db).Where("created_at < ?", before).Delete(&model.OffensiveSendConfirmation{}).Error
}

// DeleteConfirmationsOf deletes the member's rows.
func (s *Store) DeleteConfirmationsOf(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.OffensiveSendConfirmation{}).Error
}
