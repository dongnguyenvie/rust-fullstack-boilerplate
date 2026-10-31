package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
)

// TakeClaim implements biz.Store: one statement, so two moderators racing for a free item cannot
// both win.
func (s *Store) TakeClaim(ctx context.Context, typ enum.QueueItemType, itemID, moderatorID string, expires, now time.Time) (bool, error) {
	var got []string
	err := dbtx.Conn(ctx, s.db).Raw(`
INSERT INTO moderation_claims (id, item_type, item_id, moderator_id, expires_at, created_at, updated_at)
VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, ?)
ON CONFLICT (item_type, item_id) DO UPDATE
  SET moderator_id = EXCLUDED.moderator_id, expires_at = EXCLUDED.expires_at, updated_at = EXCLUDED.updated_at,
      created_at = CASE WHEN moderation_claims.moderator_id = EXCLUDED.moderator_id THEN moderation_claims.created_at ELSE EXCLUDED.created_at END
  WHERE moderation_claims.moderator_id = EXCLUDED.moderator_id OR moderation_claims.expires_at <= ?
RETURNING item_id`, string(typ), itemID, moderatorID, expires, now, now, now).Scan(&got).Error
	return len(got) > 0, err
}

// ReleaseClaim implements biz.Store.
func (s *Store) ReleaseClaim(ctx context.Context, typ enum.QueueItemType, itemID, moderatorID string) error {
	return dbtx.Conn(ctx, s.db).Where("item_type = ? AND item_id = ? AND moderator_id = ?", string(typ), itemID, moderatorID).Delete(&model.Claim{}).Error
}

// DropClaims implements biz.Store.
func (s *Store) DropClaims(ctx context.Context, typ enum.QueueItemType, itemIDs []string) error {
	return dbtx.Conn(ctx, s.db).Where("item_type = ? AND item_id IN ?", string(typ), itemIDs).Delete(&model.Claim{}).Error
}

// LiveClaims implements biz.Store.
func (s *Store) LiveClaims(ctx context.Context, typ enum.QueueItemType, itemIDs []string, now time.Time) ([]model.Claim, error) {
	if len(itemIDs) == 0 {
		return nil, nil
	}
	return all[model.Claim](dbtx.Conn(ctx, s.db).Where("item_type = ? AND item_id IN ? AND expires_at > ?", string(typ), itemIDs, now))
}

// CountLiveClaims implements biz.Store.
func (s *Store) CountLiveClaims(ctx context.Context, moderatorID string, now time.Time) (int, error) {
	return count(dbtx.Conn(ctx, s.db).Model(&model.Claim{}).Where("moderator_id = ? AND expires_at > ?", moderatorID, now))
}

// SweepClaims implements biz.Store.
func (s *Store) SweepClaims(ctx context.Context, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Where("expires_at < ?", now).Delete(&model.Claim{}).Error
}
