// Package storage is the GORM implementation of the moderation biz Store. It reads and writes the
// tables of safety (reports, user_flags, report_snapshots) and users and admin_accounts in the
// transaction of a decision: the queues close them together with the sanction (MOD-17, MOD-31).
// TODO(HF-5.23): move these reads and writes behind the owners' ports. Photo reviews and
// verification requests are the screening and verification sub-folders' storage.
package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/biz"
	"api/module/moderation/model"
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

func all[T any](q *gorm.DB) ([]T, error) {
	var rows []T
	err := q.Find(&rows).Error
	return rows, err
}

var openReports = []string{string(enum.ReportStatusOpen), string(enum.ReportStatusInReview)}

// ---- claims ----------------------------------------------------------------------------------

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
	if len(itemIDs) == 0 {
		return nil
	}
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
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Claim{}).Where("moderator_id = ? AND expires_at > ?", moderatorID, now).Count(&n).Error
	return int(n), err
}

// SweepClaims implements biz.Store.
func (s *Store) SweepClaims(ctx context.Context, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Where("expires_at < ?", now).Delete(&model.Claim{}).Error
}

// ItemState implements biz.Store.
func (s *Store) ItemState(ctx context.Context, typ enum.QueueItemType, itemID string) (bool, bool, error) {
	var tx *gorm.DB
	var openStates []string
	switch typ {
	case enum.QueueItemTypePhoto:
		tx = dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{})
		openStates = []string{string(enum.PhotoReviewStatusNeedsReview), string(enum.PhotoReviewStatusScreening)}
	case enum.QueueItemTypeVerification:
		tx = dbtx.Conn(ctx, s.db).Model(&model.Verification{})
		openStates = []string{model.VerificationPending}
	default:
		tx = dbtx.Conn(ctx, s.db).Model(&model.Report{})
		openStates = openReports
	}
	var statuses []string
	if err := tx.Where("id = ?", itemID).Limit(1).Pluck("status", &statuses).Error; err != nil {
		return false, false, err
	}
	if len(statuses) == 0 {
		return false, false, nil
	}
	status := statuses[0]
	for _, o := range openStates {
		if o == status {
			return true, true, nil
		}
	}
	return true, false, nil
}

// StaffEmails implements biz.Store.
func (s *Store) StaffEmails(ctx context.Context, ids []string) (map[string]string, error) {
	out := map[string]string{}
	if len(ids) == 0 {
		return out, nil
	}
	var rows []struct {
		ID    string
		Email string
	}
	if err := dbtx.Conn(ctx, s.db).Table("admin_accounts").Select("id, email").Where("id IN ?", ids).Scan(&rows).Error; err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.ID] = r.Email
	}
	return out, nil
}

// ---- actions and notices ----------------------------------------------------------------------

// CreateAction implements biz.Store.
func (s *Store) CreateAction(ctx context.Context, a *model.Action) error {
	return dbtx.Conn(ctx, s.db).Create(a).Error
}

// ActionByID implements biz.Store.
func (s *Store) ActionByID(ctx context.Context, id string) (*model.Action, error) {
	return dbtx.First[model.Action](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ActionsOf implements biz.Store.
func (s *Store) ActionsOf(ctx context.Context, userID string, limit int) ([]model.Action, error) {
	return all[model.Action](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("created_at DESC").Limit(limit))
}

var noticeTypes = []string{string(enum.ModerationActionTypeWarn), string(enum.ModerationActionTypeClearContent)}

// Notices implements biz.Store.
func (s *Store) Notices(ctx context.Context, userID string) ([]model.Action, error) {
	return all[model.Action](dbtx.Conn(ctx, s.db).Where("user_id = ? AND type IN ? AND acknowledged_at IS NULL", userID, noticeTypes).Order("created_at ASC"))
}

// Acknowledge implements biz.Store.
func (s *Store) Acknowledge(ctx context.Context, userID, actionID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Action{}).Where("id = ? AND user_id = ? AND type IN ? AND acknowledged_at IS NULL", actionID, userID, noticeTypes).
		Update("acknowledged_at", at).Error
}

// LatestAction implements biz.Store.
func (s *Store) LatestAction(ctx context.Context, userID string, typ enum.ModerationActionType) (*model.Action, error) {
	return dbtx.First[model.Action](dbtx.Conn(ctx, s.db).Where("user_id = ? AND type = ?", userID, string(typ)).Order("created_at DESC"))
}

// LatestSuspension implements biz.Store.
func (s *Store) LatestSuspension(ctx context.Context, userID string) (*model.Action, error) {
	return s.LatestAction(ctx, userID, enum.ModerationActionTypeSuspend)
}

// ResolveAutoHide implements biz.Store.
func (s *Store) ResolveAutoHide(ctx context.Context, userID, resolution string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Where("user_id = ? AND type = ? AND resolved_at IS NULL", userID, string(enum.UserFlagTypeAutoHidden)).
		Updates(map[string]any{"resolved_at": at, "resolution": resolution, "updated_at": at}).Error
}

// CountActionsBetween implements biz.Store: demo members are left out.
func (s *Store) CountActionsBetween(ctx context.Context, typ enum.ModerationActionType, start, end time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Action{}).Where("type = ? AND created_at >= ? AND created_at < ? AND user_id NOT IN (SELECT id FROM users WHERE is_demo)", string(typ), start, end).Count(&n).Error
	return int(n), err
}

// CountReportsBetween implements biz.Store: reports filed by demo members are left out.
func (s *Store) CountReportsBetween(ctx context.Context, start, end time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("created_at >= ? AND created_at < ? AND reporter_id NOT IN (SELECT id FROM users WHERE is_demo)", start, end).Count(&n).Error
	return int(n), err
}

// FlagsOf implements biz.Store.
func (s *Store) FlagsOf(ctx context.Context, userID string, limit int) ([]model.Flag, error) {
	return all[model.Flag](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("created_at DESC").Limit(limit))
}

// ---- ban list ---------------------------------------------------------------------------------

// InsertBanEntries implements biz.Store: values already listed keep their original row (MOD-22).
func (s *Store) InsertBanEntries(ctx context.Context, rows []model.BanEntry) (int, error) {
	if len(rows) == 0 {
		return 0, nil
	}
	res := dbtx.Conn(ctx, s.db).Clauses(onConflictNothing).Create(&rows)
	return int(res.RowsAffected), res.Error
}

// DeleteBanEntriesOfBans implements biz.Store: restore removes the entries its bans wrote, except
// reason `underage` (MOD-18, MOD-22).
func (s *Store) DeleteBanEntriesOfBans(ctx context.Context, userID string) (int, error) {
	res := dbtx.Conn(ctx, s.db).Exec(`DELETE FROM ban_entries WHERE user_id = ? AND action_id IS NOT NULL AND reason <> ?
AND action_id IN (SELECT id FROM moderation_actions WHERE type = ?)`, userID, model.UnappealableReason, string(enum.ModerationActionTypeBan))
	return int(res.RowsAffected), res.Error
}

// FindBanEntry implements biz.Store: the oldest entry matching any hash.
func (s *Store) FindBanEntry(ctx context.Context, hashes []string) (*model.BanEntry, error) {
	return dbtx.First[model.BanEntry](dbtx.Conn(ctx, s.db).Where("value_hash IN ?", hashes).Order("created_at ASC"))
}

// BanEntries implements biz.Store: newest first.
func (s *Store) BanEntries(ctx context.Context, after *time.Time, afterID string, limit int) ([]model.BanEntry, error) {
	q := dbtx.Conn(ctx, s.db).Order("created_at DESC, id DESC").Limit(limit)
	if after != nil {
		q = q.Where("(created_at, id) < (?, ?)", *after, afterID)
	}
	return all[model.BanEntry](q)
}

// BanEntryByHash implements biz.Store.
func (s *Store) BanEntryByHash(ctx context.Context, hash string) (*model.BanEntry, error) {
	return dbtx.First[model.BanEntry](dbtx.Conn(ctx, s.db).Where("value_hash = ?", hash))
}

// BanEntryByID implements biz.Store.
func (s *Store) BanEntryByID(ctx context.Context, id string) (*model.BanEntry, error) {
	return dbtx.First[model.BanEntry](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// DeleteBanEntry implements biz.Store.
func (s *Store) DeleteBanEntry(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Where("id = ?", id).Delete(&model.BanEntry{}).Error
}

// CountBanEntriesOfAction implements biz.Store.
func (s *Store) CountBanEntriesOfAction(ctx context.Context, actionIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(actionIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		ActionID string
		N        int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.BanEntry{}).Select("action_id, count(*) AS n").Where("action_id IN ?", actionIDs).Group("action_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.ActionID] = r.N
	}
	return out, err
}

// ---- appeals ----------------------------------------------------------------------------------

// CreateAppeal implements biz.Store; false when the action already has an appeal.
func (s *Store) CreateAppeal(ctx context.Context, a *model.Appeal) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Clauses(onConflictNothing).Create(a)
	return res.RowsAffected > 0, res.Error
}

// AppealByID implements biz.Store.
func (s *Store) AppealByID(ctx context.Context, id string) (*model.Appeal, error) {
	return dbtx.First[model.Appeal](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// AppealByAction implements biz.Store.
func (s *Store) AppealByAction(ctx context.Context, actionID string) (*model.Appeal, error) {
	return dbtx.First[model.Appeal](dbtx.Conn(ctx, s.db).Where("action_id = ?", actionID))
}

// AppealsByStatus implements biz.Store: pending oldest first, decided newest first.
func (s *Store) AppealsByStatus(ctx context.Context, status enum.AppealStatus, offset, limit int) ([]model.Appeal, error) {
	order := "created_at DESC, id DESC"
	if status == enum.AppealStatusPending {
		order = "created_at ASC, id ASC"
	}
	return all[model.Appeal](dbtx.Conn(ctx, s.db).Where("status = ?", string(status)).Order(order).Offset(offset).Limit(limit))
}

// DecideAppeal implements biz.Store.
func (s *Store) DecideAppeal(ctx context.Context, id string, status enum.AppealStatus, note, actorID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Appeal{}).Where("id = ? AND status = ?", id, string(enum.AppealStatusPending)).
		Updates(map[string]any{"status": string(status), "note": note, "decided_by_id": actorID, "decided_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// ReportsAbout implements biz.Store.
func (s *Store) ReportsAbout(ctx context.Context, userID string, limit int) ([]model.Report, error) {
	return all[model.Report](dbtx.Conn(ctx, s.db).Where("reported_id = ?", userID).Order("created_at DESC").Limit(limit))
}

// ReportsBy implements biz.Store.
func (s *Store) ReportsBy(ctx context.Context, userID string, limit int) ([]model.Report, error) {
	return all[model.Report](dbtx.Conn(ctx, s.db).Where("reporter_id = ?", userID).Order("created_at DESC").Limit(limit))
}

// EvidenceCounts implements biz.Store.
func (s *Store) EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(reportIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		ReportID string
		N        int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.ReportSnapshot{}).Select("report_id, count(*) AS n").Where("report_id IN ?", reportIDs).Group("report_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.ReportID] = r.N
	}
	return out, err
}

// ---- reports and flags ------------------------------------------------------------------------

const reportOrder = `EXISTS (SELECT 1 FROM user_flags f WHERE f.user_id = reports.reported_id AND f.type = 'AUTO_HIDDEN' AND f.resolved_at IS NULL) DESC,
(priority = 'URGENT') DESC,
(SELECT count(*) FROM reports o WHERE o.reported_id = reports.reported_id AND o.status IN ('OPEN','IN_REVIEW')) DESC,
is_low_trust ASC, created_at ASC, id ASC`

// ReportQueue implements biz.Store (MOD-31).
func (s *Store) ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]model.Report, error) {
	names := make([]string, len(statuses))
	for i, st := range statuses {
		names[i] = string(st)
	}
	q := dbtx.Conn(ctx, s.db).Where("status IN ?", names)
	if reason != "" {
		q = q.Where("? = ANY(reasons)", reason)
	}
	return all[model.Report](q.Order(reportOrder).Offset(offset).Limit(limit))
}

// ReportByID implements biz.Store.
func (s *Store) ReportByID(ctx context.Context, id string) (*model.Report, error) {
	return dbtx.First[model.Report](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ReportsByID implements biz.Store.
func (s *Store) ReportsByID(ctx context.Context, ids []string) ([]model.Report, error) {
	return all[model.Report](dbtx.Conn(ctx, s.db).Where("id IN ?", ids))
}

// ReportsOfTarget implements biz.Store.
func (s *Store) ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]model.Report, error) {
	return all[model.Report](dbtx.Conn(ctx, s.db).Where("reported_id = ? AND id <> ?", reportedID, exceptID).Order("created_at DESC").Limit(limit))
}

// ReportSnapshots implements biz.Store.
func (s *Store) ReportSnapshots(ctx context.Context, reportID string) ([]model.ReportSnapshot, error) {
	return all[model.ReportSnapshot](dbtx.Conn(ctx, s.db).Where("report_id = ?", reportID).Order("created_at ASC"))
}

// OpenReportsOfTarget implements biz.Store.
func (s *Store) OpenReportsOfTarget(ctx context.Context, reportedID string) ([]model.Report, error) {
	return all[model.Report](dbtx.Conn(ctx, s.db).Where("reported_id = ? AND status IN ?", reportedID, openReports))
}

// CloseReports implements biz.Store.
func (s *Store) CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("id IN ?", ids).
		Updates(map[string]any{"status": string(status), "resolution": resolution, "resolved_by_id": actorID, "resolved_at": at, "updated_at": at}).Error
}

// CloseReport implements biz.Store; false when it was no longer open.
func (s *Store) CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("id = ? AND status IN ?", id, openReports).
		Updates(map[string]any{"status": string(status), "resolution": resolution, "resolved_by_id": actorID, "resolved_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// CountOpenReports implements biz.Store.
func (s *Store) CountOpenReports(ctx context.Context, reportedID string) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("reported_id = ? AND status IN ?", reportedID, openReports).Count(&n).Error
	return int(n), err
}

// TargetStats implements biz.Store.
func (s *Store) TargetStats(ctx context.Context, ids []string) (map[string]biz.TargetStat, error) {
	out := map[string]biz.TargetStat{}
	if len(ids) == 0 {
		return out, nil
	}
	var counts []struct {
		ReportedID string
		N          int
	}
	if err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Select("reported_id, count(*) AS n").Where("reported_id IN ? AND status IN ?", ids, openReports).Group("reported_id").Scan(&counts).Error; err != nil {
		return nil, err
	}
	for _, c := range counts {
		out[c.ReportedID] = biz.TargetStat{OpenReports: c.N}
	}
	var hidden []string
	if err := dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Where("user_id IN ? AND type = ? AND resolved_at IS NULL", ids, string(enum.UserFlagTypeAutoHidden)).Pluck("user_id", &hidden).Error; err != nil {
		return nil, err
	}
	for _, id := range hidden {
		st := out[id]
		st.AutoHidden = true
		out[id] = st
	}
	return out, nil
}

// Counts implements biz.Store (MOD-92).
func (s *Store) Counts(ctx context.Context) (biz.Counts, error) {
	c := biz.Counts{ReportsByStatus: map[enum.ReportStatus]int{}}
	var by []struct {
		Status string
		N      int
	}
	if err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Select("status, count(*) AS n").Group("status").Scan(&by).Error; err != nil {
		return c, err
	}
	for _, r := range by {
		c.ReportsByStatus[enum.ReportStatus(r.Status)] = r.N
	}
	count := func(q *gorm.DB) (int, error) {
		var n int64
		err := q.Count(&n).Error
		return int(n), err
	}
	oldest := func(q *gorm.DB, col string) (*time.Time, error) {
		var ts []*time.Time
		if err := q.Order(col+" ASC").Limit(1).Pluck(col, &ts).Error; err != nil || len(ts) == 0 {
			return nil, err
		}
		return ts[0], nil
	}
	var err error
	needs := string(enum.PhotoReviewStatusNeedsReview)
	pendingV := model.VerificationPending
	if c.AutoHidden, err = count(dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Where("type = ? AND resolved_at IS NULL", string(enum.UserFlagTypeAutoHidden))); err != nil {
		return c, err
	}
	if c.PendingPhotos, err = count(dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("status = ?", needs)); err != nil {
		return c, err
	}
	if c.OpenFlags, err = count(dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Where("resolved_at IS NULL")); err != nil {
		return c, err
	}
	if c.PendingVerifications, err = count(dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("status = ?", pendingV)); err != nil {
		return c, err
	}
	if c.PendingAppeals, err = count(dbtx.Conn(ctx, s.db).Model(&model.Appeal{}).Where("status = ?", string(enum.AppealStatusPending))); err != nil {
		return c, err
	}
	if c.OldestOpenReportAt, err = oldest(dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("status IN ?", openReports), "created_at"); err != nil {
		return c, err
	}
	if c.OldestPendingPhotoAt, err = oldest(dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("status = ?", needs), "created_at"); err != nil {
		return c, err
	}
	c.OldestPendingVerificationAt, err = oldest(dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("status = ?", pendingV), "submitted_at")
	return c, err
}

// Flags implements biz.Store: unresolved, urgent first ('URGENT' sorts after 'NORMAL'), then oldest.
func (s *Store) Flags(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]model.Flag, error) {
	q := dbtx.Conn(ctx, s.db).Where("resolved_at IS NULL")
	if typ != "" {
		q = q.Where("type = ?", string(typ))
	}
	return all[model.Flag](q.Order("priority DESC, created_at ASC, id ASC").Offset(offset).Limit(limit))
}

// FlagByID implements biz.Store.
func (s *Store) FlagByID(ctx context.Context, id string) (*model.Flag, error) {
	return dbtx.First[model.Flag](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ResolveFlag implements biz.Store.
func (s *Store) ResolveFlag(ctx context.Context, id, resolution string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Flag{}).Where("id = ? AND resolved_at IS NULL", id).
		Updates(map[string]any{"resolved_at": at, "resolution": resolution, "updated_at": at}).Error
}
