// Package storage is the GORM implementation of the safety biz Store.
package storage

import (
	"context"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/safety/biz"
	"api/module/safety/model"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

// New returns the store.
func New(db *gorm.DB) *Store { return &Store{db: db} }

var _ biz.Store = (*Store)(nil)

// InTx implements biz.Store.
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}

func count(q *gorm.DB) (int, error) {
	var n int64
	err := q.Count(&n).Error
	return int(n), err
}

func statuses(in []enum.ReportStatus) []string {
	out := make([]string, len(in))
	for i, s := range in {
		out[i] = string(s)
	}
	return out
}

// CreateBlock implements biz.Store.
func (s *Store) CreateBlock(ctx context.Context, b *model.Block) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{DoNothing: true}).Create(b)
	return res.RowsAffected > 0, res.Error
}

// BlockedAmong implements biz.Store.
func (s *Store) BlockedAmong(ctx context.Context, viewerID string, ids []string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT blocked_id::text FROM blocks WHERE blocker_id = ? AND blocked_id::text IN ?
		UNION SELECT blocker_id::text FROM blocks WHERE blocked_id = ? AND blocker_id::text IN ?`,
		viewerID, ids, viewerID, ids).Scan(&out).Error
	return out, err
}

// BlockedIDs implements biz.Store.
func (s *Store) BlockedIDs(ctx context.Context, userID string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT blocked_id::text FROM blocks WHERE blocker_id = ?
		UNION SELECT blocker_id::text FROM blocks WHERE blocked_id = ?`, userID, userID).Scan(&out).Error
	return out, err
}

// IsBlockedEitherWay implements biz.Store.
func (s *Store) IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error) {
	n, err := count(dbtx.Conn(ctx, s.db).Model(&model.Block{}).Where("(blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)", a, b, b, a))
	return n > 0, err
}

// DeleteBlocksOf implements biz.Store.
func (s *Store) DeleteBlocksOf(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("blocker_id = ? OR blocked_id = ?", userID, userID).Delete(&model.Block{}).Error
}

// OpenReport implements biz.Store.
func (s *Store) OpenReport(ctx context.Context, reporterID, reportedID string, since time.Time) (*model.Report, error) {
	return dbtx.First[model.Report](dbtx.Conn(ctx, s.db).Where("reporter_id = ? AND reported_id = ? AND status IN ? AND created_at >= ?",
		reporterID, reportedID, statuses(model.OpenReportStatuses), since).Order("created_at DESC"))
}

// CreateReport implements biz.Store.
func (s *Store) CreateReport(ctx context.Context, r *model.Report) error {
	return dbtx.Conn(ctx, s.db).Create(r).Error
}

// UpdateReport implements biz.Store.
func (s *Store) UpdateReport(ctx context.Context, r *model.Report) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("id = ?", r.ID).Updates(map[string]any{
		"reasons": r.Reasons, "details": r.Details, "conversation_id": r.ConversationID,
		"priority": r.Priority, "updated_at": r.UpdatedAt,
	}).Error
}

// CreateSnapshot implements biz.Store.
func (s *Store) CreateSnapshot(ctx context.Context, r *model.ReportSnapshot) error {
	return dbtx.Conn(ctx, s.db).Create(r).Error
}

// DismissedAsNotAViolation implements biz.Store.
func (s *Store) DismissedAsNotAViolation(ctx context.Context, reporterID string, since time.Time) (int, error) {
	return count(dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("reporter_id = ? AND resolution = ? AND resolved_at >= ?",
		reporterID, enum.ReportResolutionNotAViolation, since))
}

// TrustedOpenReporters implements biz.Store.
func (s *Store) TrustedOpenReporters(ctx context.Context, reportedID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).
		Where("reported_id = ? AND status IN ? AND is_low_trust = false AND created_at >= ? AND (resolution IS NULL OR resolution <> ?)",
			reportedID, statuses(model.OpenReportStatuses), since, enum.ReportResolutionNotAViolation).
		Distinct("reporter_id").Count(&n).Error
	return int(n), err
}

// RaiseOpenReportsToUrgent implements biz.Store.
func (s *Store) RaiseOpenReportsToUrgent(ctx context.Context, reportedID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("reported_id = ? AND status IN ?", reportedID, statuses(model.OpenReportStatuses)).
		Updates(map[string]any{"priority": enum.ModerationPriorityUrgent, "updated_at": at}).Error
}

// OpenFlag implements biz.Store.
func (s *Store) OpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (*model.UserFlag, error) {
	return dbtx.First[model.UserFlag](dbtx.Conn(ctx, s.db).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, typ))
}

// HasOpenFlag implements biz.Store.
func (s *Store) HasOpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (bool, error) {
	n, err := count(dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, typ))
	return n > 0, err
}

// CreateFlag implements biz.Store.
func (s *Store) CreateFlag(ctx context.Context, f *model.UserFlag) error {
	return dbtx.Conn(ctx, s.db).Create(f).Error
}

// SetFlagPriority implements biz.Store.
func (s *Store) SetFlagPriority(ctx context.Context, flagID string, p enum.ModerationPriority, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("id = ?", flagID).Updates(map[string]any{"priority": p, "updated_at": at}).Error
}

// ResolveFlag implements biz.Store.
func (s *Store) ResolveFlag(ctx context.Context, userID string, typ enum.UserFlagType, resolution string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, typ).
		Updates(map[string]any{"resolved_at": at, "resolution": resolution, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// RecentClearedFlag implements biz.Store.
func (s *Store) RecentClearedFlag(ctx context.Context, userID string, typ enum.UserFlagType, since time.Time) (bool, error) {
	n, err := count(dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where(
		"user_id = ? AND type = ? AND (resolved_at IS NULL OR (resolution = ? AND resolved_at > ?))",
		userID, typ, model.ResolutionClear, since))
	return n > 0, err
}

// CreateConfirmation implements biz.Store.
func (s *Store) CreateConfirmation(ctx context.Context, c *model.OffensiveSendConfirmation) error {
	return dbtx.Conn(ctx, s.db).Create(c).Error
}

// CountConfirmations implements biz.Store.
func (s *Store) CountConfirmations(ctx context.Context, userID string, since time.Time) (int, error) {
	return count(dbtx.Conn(ctx, s.db).Model(&model.OffensiveSendConfirmation{}).Where("user_id = ? AND created_at > ?", userID, since))
}

// DeleteConfirmationsBefore implements biz.Store.
func (s *Store) DeleteConfirmationsBefore(ctx context.Context, before time.Time) error {
	return dbtx.Conn(ctx, s.db).Where("created_at < ?", before).Delete(&model.OffensiveSendConfirmation{}).Error
}

// DeleteConfirmationsOf implements biz.Store.
func (s *Store) DeleteConfirmationsOf(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.OffensiveSendConfirmation{}).Error
}

// ContactSummary implements biz.Store.
func (s *Store) ContactSummary(ctx context.Context, ownerID string) (int, *time.Time, error) {
	var row struct {
		N   int64
		Max *time.Time
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.ContactBlock{}).Select("count(*) AS n, max(created_at) AS max").Where("owner_id = ?", ownerID).Scan(&row).Error
	return int(row.N), row.Max, err
}

// ReplaceContactBlocks implements biz.Store.
func (s *Store) ReplaceContactBlocks(ctx context.Context, ownerID string, rows []model.ContactBlock) error {
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("owner_id = ?", ownerID).Delete(&model.ContactBlock{}).Error; err != nil {
			return err
		}
		if len(rows) == 0 {
			return nil
		}
		return tx.CreateInBatches(rows, 1000).Error
	})
}

// DeleteContactBlocks implements biz.Store.
func (s *Store) DeleteContactBlocks(ctx context.Context, ownerID string) error {
	return dbtx.Conn(ctx, s.db).Where("owner_id = ?", ownerID).Delete(&model.ContactBlock{}).Error
}

// ExcludedByContacts implements biz.Store.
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

// IndexWatermark implements biz.Store.
func (s *Store) IndexWatermark(ctx context.Context, version string) (time.Time, error) {
	var t *time.Time
	err := dbtx.Conn(ctx, s.db).Model(&model.ContactIndexState{}).Select("max(indexed_at)").Where("pepper_version = ?", version).Scan(&t).Error
	if t == nil {
		return time.Unix(0, 0), err
	}
	return *t, err
}

// IndexState implements biz.Store.
func (s *Store) IndexState(ctx context.Context, userID string) (*model.ContactIndexState, error) {
	return dbtx.First[model.ContactIndexState](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// ReplaceIdentityHashes implements biz.Store.
func (s *Store) ReplaceIdentityHashes(ctx context.Context, userID string, rows []model.ContactIdentityHash, state model.ContactIndexState) error {
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ?", userID).Delete(&model.ContactIdentityHash{}).Error; err != nil {
			return err
		}
		if len(rows) > 0 {
			if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&rows).Error; err != nil {
				return err
			}
		}
		return tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"pepper_version", "indexed_at"}),
		}).Create(&state).Error
	})
}

// DeleteContactIndex implements biz.Store.
func (s *Store) DeleteContactIndex(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ?", userID).Delete(&model.ContactIdentityHash{}).Error; err != nil {
			return err
		}
		return tx.Where("user_id = ?", userID).Delete(&model.ContactIndexState{}).Error
	})
}

// AutoHiddenIDs implements biz.Store.
func (s *Store) AutoHiddenIDs(ctx context.Context) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("type = ? AND resolved_at IS NULL", enum.UserFlagTypeAutoHidden).Pluck("user_id", &out).Error
	return out, err
}
