package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/safety/model"
)

// ContactSummary is the count and last change of the owner's blocked hashes.
func (s *Store) ContactSummary(ctx context.Context, ownerID string) (int, *time.Time, error) {
	var row struct {
		N   int64
		Max *time.Time
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.ContactBlock{}).Select("count(*) AS n, max(created_at) AS max").Where("owner_id = ?", ownerID).Scan(&row).Error
	return int(row.N), row.Max, err
}

// ReplaceContactBlocks replaces the owner's whole set in one transaction.
func (s *Store) ReplaceContactBlocks(ctx context.Context, ownerID string, rows []model.ContactBlock) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := dbtx.Conn(ctx, s.db)
		if err := db.Where("owner_id = ?", ownerID).Delete(&model.ContactBlock{}).Error; err != nil {
			return err
		}
		if len(rows) == 0 {
			return nil
		}
		return db.CreateInBatches(rows, 1000).Error
	})
}

// DeleteContactBlocks deletes the owner's set.
func (s *Store) DeleteContactBlocks(ctx context.Context, ownerID string) error {
	return dbtx.Conn(ctx, s.db).Where("owner_id = ?", ownerID).Delete(&model.ContactBlock{}).Error
}

// ExcludedByContacts are the members the viewer blocked by contact, and the owners who did so to
// the viewer.
func (s *Store) ExcludedByContacts(ctx context.Context, viewerID string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT h.user_id::text FROM contact_blocks b
		JOIN contact_identity_hashes h ON h.kind = b.kind AND h.hash = b.hash AND h.pepper_version = b.pepper_version
		WHERE b.owner_id = ? AND h.user_id <> ?
		UNION
		SELECT b.owner_id::text FROM contact_identity_hashes h
		JOIN contact_blocks b ON h.kind = b.kind AND h.hash = b.hash AND h.pepper_version = b.pepper_version
		WHERE h.user_id = ? AND b.owner_id <> ?`, viewerID, viewerID, viewerID, viewerID).Scan(&out).Error
	return out, err
}
