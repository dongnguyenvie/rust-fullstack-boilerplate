// Package storage is the GORM implementation of the moderation biz Store. It reads and writes the
// tables of safety (reports, user_flags) and photos (photos, profile_videos) and profiles in the
// transaction of a decision: the queues close them together with the sanction (MOD-17, MOD-31).
// TODO(HF-3.x): move these writes behind the owners' ports once they offer them.
package storage

import (
	"context"
	"time"

	"github.com/lib/pq"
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

var clearColumn = map[enum.ClearableField]string{
	enum.ClearableFieldBio: "bio", enum.ClearableFieldJobTitle: "job_title", enum.ClearableFieldCompany: "company", enum.ClearableFieldSchool: "school",
}

// ClearField implements biz.Store (PRO-145 for PROMPTS: the audit entry keeps `key: answer` lines).
func (s *Store) ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error) {
	if field == enum.ClearableFieldPrompts {
		var rows []struct{ PromptKey, Answer string }
		if err := dbtx.Conn(ctx, s.db).Table("profile_prompts").Select("prompt_key, answer").Where("user_id = ?", userID).Order("position ASC").Scan(&rows).Error; err != nil {
			return nil, err
		}
		if err := dbtx.Conn(ctx, s.db).Exec("DELETE FROM profile_prompts WHERE user_id = ?", userID).Error; err != nil {
			return nil, err
		}
		if len(rows) == 0 {
			return nil, nil
		}
		out := ""
		for i, r := range rows {
			if i > 0 {
				out += "\n"
			}
			out += r.PromptKey + ": " + r.Answer
		}
		return &out, nil
	}
	col, ok := clearColumn[field]
	if !ok {
		return nil, model.ErrFieldRequired
	}
	var old []*string
	if err := dbtx.Conn(ctx, s.db).Table("profiles").Where("user_id = ?", userID).Pluck(col, &old).Error; err != nil {
		return nil, err
	}
	if len(old) == 0 {
		return nil, nil
	}
	err := dbtx.Conn(ctx, s.db).Table("profiles").Where("user_id = ?", userID).Update(col, nil).Error
	return old[0], err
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

// PhotoReviewsOf implements biz.Store.
func (s *Store) PhotoReviewsOf(ctx context.Context, userID string) ([]model.PhotoReview, error) {
	return all[model.PhotoReview](dbtx.Conn(ctx, s.db).Where("user_id = ? AND kind = ? AND photo_id IS NOT NULL", userID, string(enum.PhotoReviewKindProfile)).Order("created_at DESC"))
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

// ---- photo reviews ----------------------------------------------------------------------------

// CreateReview implements biz.Store.
func (s *Store) CreateReview(ctx context.Context, r *model.PhotoReview) error {
	return dbtx.Conn(ctx, s.db).Create(r).Error
}

// ReviewByID implements biz.Store.
func (s *Store) ReviewByID(ctx context.Context, id string) (*model.PhotoReview, error) {
	return dbtx.First[model.PhotoReview](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// UpdateReview implements biz.Store.
func (s *Store) UpdateReview(ctx context.Context, r *model.PhotoReview) error {
	return dbtx.Conn(ctx, s.db).Save(r).Error
}

// NeedsReview implements biz.Store.
func (s *Store) NeedsReview(ctx context.Context, offset, limit int) ([]model.PhotoReview, error) {
	return all[model.PhotoReview](dbtx.Conn(ctx, s.db).Where("status = ?", string(enum.PhotoReviewStatusNeedsReview)).
		Order("priority DESC, created_at ASC, id ASC").Offset(offset).Limit(limit))
}

// RejectedCountByOwner implements biz.Store.
func (s *Store) RejectedCountByOwner(ctx context.Context, ownerIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(ownerIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		UserID string
		N      int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Select("user_id, count(*) AS n").Where("user_id IN ? AND status = ?", ownerIDs, string(enum.PhotoReviewStatusRejected)).Group("user_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.UserID] = r.N
	}
	return out, err
}

// RejectedHashes implements biz.Store.
func (s *Store) RejectedHashes(ctx context.Context, userID, exceptID string, limit int) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("user_id = ? AND status = ? AND phash IS NOT NULL AND id <> ?", userID, string(enum.PhotoReviewStatusRejected), exceptID).
		Order("created_at DESC").Limit(limit).Pluck("phash", &out).Error
	return out, err
}

// AutoRejectionsSince implements biz.Store.
func (s *Store) AutoRejectionsSince(ctx context.Context, userID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.PhotoReview{}).Where("user_id = ? AND status = ? AND reviewed_by_id IS NULL AND updated_at >= ?", userID, string(enum.PhotoReviewStatusRejected), since).Count(&n).Error
	return int(n), err
}

// StuckScreenings implements biz.Store.
func (s *Store) StuckScreenings(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error) {
	return all[model.PhotoReview](dbtx.Conn(ctx, s.db).Where("status = ? AND created_at < ?", string(enum.PhotoReviewStatusScreening), before).Limit(limit))
}

// PendingWithoutReview implements biz.Store: PENDING photos and videos with no screening row.
func (s *Store) PendingWithoutReview(ctx context.Context, before time.Time, limit int) ([]biz.UnscreenedMedia, error) {
	var photos []struct{ ID, UserID, StorageKey, Bucket string }
	if err := dbtx.Conn(ctx, s.db).Raw(`SELECT p.id, p.user_id, p.storage_key, p.bucket FROM photos p
WHERE p.moderation_status = 'PENDING' AND p.deleted_at IS NULL AND p.created_at < ?
AND NOT EXISTS (SELECT 1 FROM photo_reviews r WHERE r.kind = 'PROFILE' AND r.photo_id = p.id) LIMIT ?`, before, limit).Scan(&photos).Error; err != nil {
		return nil, err
	}
	var videos []struct{ ID, UserID, StorageKey, Bucket string }
	if err := dbtx.Conn(ctx, s.db).Raw(`SELECT v.id, v.user_id, v.storage_key, v.bucket FROM profile_videos v
WHERE v.moderation_status = 'PENDING' AND v.deleted_at IS NULL AND v.created_at < ?
AND NOT EXISTS (SELECT 1 FROM photo_reviews r WHERE r.kind = 'VIDEO' AND r.video_id = v.id) LIMIT ?`, before, limit).Scan(&videos).Error; err != nil {
		return nil, err
	}
	out := make([]biz.UnscreenedMedia, 0, len(photos)+len(videos))
	for _, p := range photos {
		out = append(out, biz.UnscreenedMedia{Kind: enum.PhotoReviewKindProfile, UserID: p.UserID, Photo: p.ID, Key: p.StorageKey, Bucket: p.Bucket})
	}
	for _, v := range videos {
		out = append(out, biz.UnscreenedMedia{Kind: enum.PhotoReviewKindVideo, UserID: v.UserID, Video: v.ID, Key: v.StorageKey, Bucket: v.Bucket})
	}
	return out, nil
}

// ApprovedMedia implements biz.Store: the member's live APPROVED photos and video.
func (s *Store) ApprovedMedia(ctx context.Context, userID string) ([]biz.UnscreenedMedia, error) {
	var photos []struct{ ID, StorageKey, Bucket string }
	if err := dbtx.Conn(ctx, s.db).Table("photos").Select("id, storage_key, bucket").Where("user_id = ? AND deleted_at IS NULL AND moderation_status = 'APPROVED'", userID).Scan(&photos).Error; err != nil {
		return nil, err
	}
	var videos []struct{ ID, StorageKey, Bucket string }
	if err := dbtx.Conn(ctx, s.db).Table("profile_videos").Select("id, storage_key, bucket").Where("user_id = ? AND deleted_at IS NULL AND moderation_status = 'APPROVED'", userID).Scan(&videos).Error; err != nil {
		return nil, err
	}
	out := make([]biz.UnscreenedMedia, 0, len(photos)+len(videos))
	for _, p := range photos {
		out = append(out, biz.UnscreenedMedia{Kind: enum.PhotoReviewKindProfile, UserID: userID, Photo: p.ID, Key: p.StorageKey, Bucket: p.Bucket})
	}
	for _, v := range videos {
		out = append(out, biz.UnscreenedMedia{Kind: enum.PhotoReviewKindVideo, UserID: userID, Video: v.ID, Key: v.StorageKey, Bucket: v.Bucket})
	}
	return out, nil
}

// RejectedDue implements biz.Store.
func (s *Store) RejectedDue(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error) {
	return all[model.PhotoReview](dbtx.Conn(ctx, s.db).Where("status = ? AND purged_at IS NULL AND updated_at < ?", string(enum.PhotoReviewStatusRejected), before).Order("updated_at ASC").Limit(limit))
}

// IsMainPhoto implements biz.Store.
func (s *Store) IsMainPhoto(ctx context.Context, photoID string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Table("photos").Where("id = ? AND deleted_at IS NULL AND position = 0", photoID).Count(&n).Error
	return n > 0, err
}

// SetMediaStatus implements biz.Store.
func (s *Store) SetMediaStatus(ctx context.Context, r *model.PhotoReview, status enum.PhotoModerationStatus, reason *string, at time.Time) (string, error) {
	table, id := "photos", ""
	if r.VideoID != nil {
		table, id = "profile_videos", *r.VideoID
	} else if r.PhotoID != nil {
		id = *r.PhotoID
	} else {
		return "", nil
	}
	var prev []string
	if err := dbtx.Conn(ctx, s.db).Table(table).Where("id = ?", id).Pluck("moderation_status", &prev).Error; err != nil {
		return "", err
	}
	err := dbtx.Conn(ctx, s.db).Table(table).Where("id = ? AND deleted_at IS NULL", id).
		Updates(map[string]any{"moderation_status": string(status), "rejection_reason": reason, "moderated_at": at, "updated_at": at}).Error
	if len(prev) == 0 {
		return "", err
	}
	return prev[0], err
}

// RewriteOriginal implements biz.Store.
func (s *Store) RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error {
	return dbtx.Conn(ctx, s.db).Table("photos").Where("id = ? AND storage_key = ?", photoID, key).
		Updates(map[string]any{"content_type": contentType, "size_bytes": size, "width": width, "height": height}).Error
}

// ---- verification -----------------------------------------------------------------------------

// CreateVerification implements biz.Store.
func (s *Store) CreateVerification(ctx context.Context, v *model.Verification) error {
	if v.PhotoIDs == nil {
		v.PhotoIDs = pq.StringArray{}
	}
	return dbtx.Conn(ctx, s.db).Create(v).Error
}

// VerificationByID implements biz.Store.
func (s *Store) VerificationByID(ctx context.Context, id string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// OwnedVerification implements biz.Store.
func (s *Store) OwnedVerification(ctx context.Context, userID, id string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("id = ? AND user_id = ?", id, userID))
}

// UpdateVerification implements biz.Store.
func (s *Store) UpdateVerification(ctx context.Context, v *model.Verification) error {
	if v.PhotoIDs == nil {
		v.PhotoIDs = pq.StringArray{}
	}
	return dbtx.Conn(ctx, s.db).Save(v).Error
}

// DeleteStartedVerifications implements biz.Store: one member's STARTED requests when userID is
// set, otherwise every STARTED request created before `before`.
func (s *Store) DeleteStartedVerifications(ctx context.Context, userID string, before *time.Time) error {
	q := dbtx.Conn(ctx, s.db).Where("status = ?", model.VerificationStarted)
	if userID != "" {
		q = q.Where("user_id = ?", userID)
	}
	if before != nil {
		q = q.Where("created_at < ?", *before)
	}
	return q.Delete(&model.Verification{}).Error
}

// PendingVerification implements biz.Store.
func (s *Store) PendingVerification(ctx context.Context, userID string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("user_id = ? AND status = ?", userID, model.VerificationPending))
}

// LatestVerification implements biz.Store.
func (s *Store) LatestVerification(ctx context.Context, userID string) (*model.Verification, error) {
	return dbtx.First[model.Verification](dbtx.Conn(ctx, s.db).Where("user_id = ? AND status <> ?", userID, model.VerificationStarted).Order("created_at DESC"))
}

// RejectedVerificationsSince implements biz.Store.
func (s *Store) RejectedVerificationsSince(ctx context.Context, userID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("user_id = ? AND status = ? AND decided_at >= ?", userID, model.VerificationRejected, since).Count(&n).Error
	return int(n), err
}

// RejectedVerifications implements biz.Store.
func (s *Store) RejectedVerifications(ctx context.Context, userIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(userIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		UserID string
		N      int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Select("user_id, count(*) AS n").Where("user_id IN ? AND status = ?", userIDs, model.VerificationRejected).Group("user_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.UserID] = r.N
	}
	return out, err
}

// PendingVerifications implements biz.Store.
func (s *Store) PendingVerifications(ctx context.Context, offset, limit int) ([]model.Verification, error) {
	return all[model.Verification](dbtx.Conn(ctx, s.db).Where("status = ?", model.VerificationPending).Order("submitted_at ASC, id ASC").Offset(offset).Limit(limit))
}

// DecideVerification implements biz.Store.
func (s *Store) DecideVerification(ctx context.Context, v *model.Verification, approve bool, at time.Time) (bool, error) {
	status := model.VerificationRejected
	if approve {
		status = model.VerificationApproved
	}
	res := dbtx.Conn(ctx, s.db).Model(&model.Verification{}).Where("id = ? AND status = ?", v.ID, model.VerificationPending).
		Updates(map[string]any{"status": status, "method": v.Method, "reason": v.Reason, "reviewed_by_id": v.ReviewedByID, "decided_at": at, "updated_at": at})
	if res.RowsAffected > 0 {
		v.Status, v.DecidedAt = status, &at
	}
	return res.RowsAffected > 0, res.Error
}

// SelfiesDue implements biz.Store.
func (s *Store) SelfiesDue(ctx context.Context, before time.Time, limit int) ([]model.Verification, error) {
	return all[model.Verification](dbtx.Conn(ctx, s.db).Where("status IN ? AND selfie_deleted_at IS NULL AND decided_at < ?", []string{model.VerificationApproved, model.VerificationRejected}, before).Limit(limit))
}

// VerificationsOf implements biz.Store.
func (s *Store) VerificationsOf(ctx context.Context, userID string) ([]model.Verification, error) {
	return all[model.Verification](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// DeleteVerificationsOf implements biz.Store.
func (s *Store) DeleteVerificationsOf(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.Verification{}).Error
}

// ProfileBadge implements biz.Store.
func (s *Store) ProfileBadge(ctx context.Context, userID string) (*time.Time, []string, error) {
	var row struct {
		VerifiedAt       *time.Time
		VerifiedPhotoIDs pq.StringArray `gorm:"type:text[]"`
	}
	res := dbtx.Conn(ctx, s.db).Table("profiles").Select("verified_at, verified_photo_ids").Where("user_id = ?", userID).Limit(1).Scan(&row)
	return row.VerifiedAt, row.VerifiedPhotoIDs, res.Error
}

// ApprovedPhotos implements biz.Store.
func (s *Store) ApprovedPhotos(ctx context.Context, ids []string) ([]biz.MediaRef, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	var rows []struct {
		ID, StorageKey, Bucket string
		Position               int
	}
	err := dbtx.Conn(ctx, s.db).Table("photos").Select("id, storage_key, bucket, position").Where("id IN ? AND deleted_at IS NULL AND moderation_status = 'APPROVED'", ids).Order("position ASC").Scan(&rows).Error
	return refs(rows), err
}

// ApprovedPhotosOf implements biz.Store.
func (s *Store) ApprovedPhotosOf(ctx context.Context, userID string) ([]biz.MediaRef, error) {
	var rows []struct {
		ID, StorageKey, Bucket string
		Position               int
	}
	err := dbtx.Conn(ctx, s.db).Table("photos").Select("id, storage_key, bucket, position").Where("user_id = ? AND deleted_at IS NULL AND moderation_status = 'APPROVED'", userID).Order("position ASC").Scan(&rows).Error
	return refs(rows), err
}

func refs(rows []struct {
	ID, StorageKey, Bucket string
	Position               int
}) []biz.MediaRef {
	out := make([]biz.MediaRef, len(rows))
	for i, r := range rows {
		out[i] = biz.MediaRef{ID: r.ID, Key: r.StorageKey, Bucket: r.Bucket, Position: r.Position}
	}
	return out
}

// MainApprovedPhoto implements biz.Store: the live approved photo at the lowest position, "" if none.
func (s *Store) MainApprovedPhoto(ctx context.Context, userID string) (string, error) {
	var ids []string
	err := dbtx.Conn(ctx, s.db).Table("photos").Where("user_id = ? AND deleted_at IS NULL AND moderation_status = 'APPROVED'", userID).Order("position ASC").Limit(1).Pluck("id", &ids).Error
	if err != nil || len(ids) == 0 {
		return "", err
	}
	return ids[0], nil
}

// SetVerified implements biz.Store.
func (s *Store) SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error {
	return dbtx.Conn(ctx, s.db).Table("profiles").Where("user_id = ?", userID).
		Updates(map[string]any{"verified_at": at, "verified_photo_ids": pq.StringArray(photoIDs), "updated_at": at}).Error
}
