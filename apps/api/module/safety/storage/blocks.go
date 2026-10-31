package storage

import (
	"context"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/safety/model"
)

// CreateBlock inserts the pair; false when it already existed.
func (s *Store) CreateBlock(ctx context.Context, b *model.Block) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{DoNothing: true}).Create(b)
	return res.RowsAffected > 0, res.Error
}

// BlockedAmong lists the ids of ids in a block with the viewer, either way.
func (s *Store) BlockedAmong(ctx context.Context, viewerID string, ids []string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT blocked_id::text FROM blocks WHERE blocker_id = ? AND blocked_id::text IN ?
		UNION SELECT blocker_id::text FROM blocks WHERE blocked_id = ? AND blocker_id::text IN ?`,
		viewerID, ids, viewerID, ids).Scan(&out).Error
	return out, err
}

// BlockedIDs lists the members in a block with userID, either way.
func (s *Store) BlockedIDs(ctx context.Context, userID string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT blocked_id::text FROM blocks WHERE blocker_id = ?
		UNION SELECT blocker_id::text FROM blocks WHERE blocked_id = ?`, userID, userID).Scan(&out).Error
	return out, err
}

// IsBlockedEitherWay reports a block between a and b.
func (s *Store) IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error) {
	n, err := count(dbtx.Conn(ctx, s.db).Model(&model.Block{}).Where("(blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)", a, b, b, a))
	return n > 0, err
}

// DeleteBlocksOf deletes every block the member is part of.
func (s *Store) DeleteBlocksOf(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("blocker_id = ? OR blocked_id = ?", userID, userID).Delete(&model.Block{}).Error
}
