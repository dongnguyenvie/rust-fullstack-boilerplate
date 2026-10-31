package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/safety/biz"
	"api/module/safety/model"
)

var _ biz.ModerationReadsStore = (*Store)(nil)

// openReportStatuses are the report states that still wait for a moderator.
var openReportStatuses = []string{string(enum.ReportStatusOpen), string(enum.ReportStatusInReview)}

func moderationReport(r model.Report) biz.ModerationReport {
	out := biz.ModerationReport{
		ID: r.ID, ReporterID: r.ReporterID, ReportedID: r.ReportedID, Reasons: []string(r.Reasons), Details: r.Details, Context: r.Context,
		ConversationID: r.ConversationID, Status: r.Status, Priority: r.Priority, IsLowTrust: r.IsLowTrust,
		ResolvedByID: r.ResolvedByID, ResolvedAt: r.ResolvedAt, CreatedAt: r.CreatedAt,
	}
	if r.Resolution != nil {
		res := string(*r.Resolution)
		out.Resolution = &res
	}
	return out
}

func moderationReports(q *gorm.DB) ([]biz.ModerationReport, error) {
	var rows []model.Report
	if err := q.Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.ModerationReport, len(rows))
	for i, r := range rows {
		out[i] = moderationReport(r)
	}
	return out, nil
}

func moderationFlags(q *gorm.DB) ([]biz.ModerationFlag, error) {
	var rows []model.UserFlag
	if err := q.Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.ModerationFlag, len(rows))
	for i, f := range rows {
		out[i] = moderationFlag(f)
	}
	return out, nil
}

func moderationFlag(f model.UserFlag) biz.ModerationFlag {
	return biz.ModerationFlag{ID: f.ID, UserID: f.UserID, Type: f.Type, Priority: f.Priority, Details: f.Details, Resolution: f.Resolution, CreatedAt: f.CreatedAt, ResolvedAt: f.ResolvedAt}
}

// reportQueueOrder is the order of MOD-31.
const reportQueueOrder = `EXISTS (SELECT 1 FROM user_flags f WHERE f.user_id = reports.reported_id AND f.type = 'AUTO_HIDDEN' AND f.resolved_at IS NULL) DESC,
(priority = 'URGENT') DESC,
(SELECT count(*) FROM reports o WHERE o.reported_id = reports.reported_id AND o.status IN ('OPEN','IN_REVIEW')) DESC,
is_low_trust ASC, created_at ASC, id ASC`

// ReportQueue implements biz.ModerationReadsStore (MOD-31).
func (s *Store) ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]biz.ModerationReport, error) {
	names := make([]string, len(statuses))
	for i, st := range statuses {
		names[i] = string(st)
	}
	q := dbtx.Conn(ctx, s.db).Where("status IN ?", names)
	if reason != "" {
		q = q.Where("? = ANY(reasons)", reason)
	}
	return moderationReports(q.Order(reportQueueOrder).Offset(offset).Limit(limit))
}

// ReportByID implements biz.ModerationReadsStore.
func (s *Store) ReportByID(ctx context.Context, id string) (*biz.ModerationReport, error) {
	r, err := dbtx.First[model.Report](dbtx.Conn(ctx, s.db).Where("id = ?", id))
	if err != nil || r == nil {
		return nil, err
	}
	out := moderationReport(*r)
	return &out, nil
}

// ReportsOfTarget implements biz.ModerationReadsStore.
func (s *Store) ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]biz.ModerationReport, error) {
	return moderationReports(dbtx.Conn(ctx, s.db).Where("reported_id = ? AND id <> ?", reportedID, exceptID).Order("created_at DESC").Limit(limit))
}

// ReportsAboutMembers implements biz.ModerationReadsStore: one query for every member.
func (s *Store) ReportsAboutMembers(ctx context.Context, userIDs []string, perMember int) ([]biz.ModerationReport, error) {
	var rows []model.Report
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT r.* FROM (
  SELECT reports.*, row_number() OVER (PARTITION BY reported_id ORDER BY created_at DESC) AS rn FROM reports WHERE reported_id IN ?
) r WHERE r.rn <= ? ORDER BY r.reported_id, r.created_at DESC`, userIDs, perMember).Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	out := make([]biz.ModerationReport, len(rows))
	for i, r := range rows {
		out[i] = moderationReport(r)
	}
	return out, nil
}

// ReportsBy implements biz.ModerationReadsStore.
func (s *Store) ReportsBy(ctx context.Context, reporterID string, limit int) ([]biz.ModerationReport, error) {
	return moderationReports(dbtx.Conn(ctx, s.db).Where("reporter_id = ?", reporterID).Order("created_at DESC").Limit(limit))
}

// OpenReportsOfTarget implements biz.ModerationReadsStore.
func (s *Store) OpenReportsOfTarget(ctx context.Context, reportedID string) ([]biz.ModerationReport, error) {
	return moderationReports(dbtx.Conn(ctx, s.db).Where("reported_id = ? AND status IN ?", reportedID, openReportStatuses))
}

// CloseReports implements biz.ModerationReadsStore.
func (s *Store) CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("id IN ?", ids).
		Updates(map[string]any{"status": string(status), "resolution": resolution, "resolved_by_id": actorID, "resolved_at": at, "updated_at": at}).Error
}

// CloseReport implements biz.ModerationReadsStore; false when it was no longer open.
func (s *Store) CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("id = ? AND status IN ?", id, openReportStatuses).
		Updates(map[string]any{"status": string(status), "resolution": resolution, "resolved_by_id": actorID, "resolved_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// CountOpenReports implements biz.ModerationReadsStore.
func (s *Store) CountOpenReports(ctx context.Context, reportedID string) (int, error) {
	return count(dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("reported_id = ? AND status IN ?", reportedID, openReportStatuses))
}

// TargetStats implements biz.ModerationReadsStore.
func (s *Store) TargetStats(ctx context.Context, ids []string) (map[string]biz.ModerationTargetStat, error) {
	out := map[string]biz.ModerationTargetStat{}
	var counts []struct {
		ReportedID string
		N          int
	}
	if err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Select("reported_id, count(*) AS n").Where("reported_id IN ? AND status IN ?", ids, openReportStatuses).Group("reported_id").Scan(&counts).Error; err != nil {
		return nil, err
	}
	for _, c := range counts {
		out[c.ReportedID] = biz.ModerationTargetStat{OpenReports: c.N}
	}
	var hidden []string
	if err := dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("user_id IN ? AND type = ? AND resolved_at IS NULL", ids, string(enum.UserFlagTypeAutoHidden)).Pluck("user_id", &hidden).Error; err != nil {
		return nil, err
	}
	for _, id := range hidden {
		st := out[id]
		st.AutoHidden = true
		out[id] = st
	}
	return out, nil
}

// ReportersBetween implements biz.ModerationReadsStore.
func (s *Store) ReportersBetween(ctx context.Context, start, end time.Time) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("created_at >= ? AND created_at < ?", start, end).Pluck("reporter_id", &out).Error
	return out, err
}

// ReportedUserOf implements biz.ModerationReadsStore.
func (s *Store) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	r, err := dbtx.First[model.Report](dbtx.Conn(ctx, s.db).Select("id", "reported_id").Where("id = ?", reportID))
	if err != nil || r == nil {
		return "", false, err
	}
	return r.ReportedID, true, nil
}

// FlaggedAmong implements biz.ModerationReadsStore.
func (s *Store) FlaggedAmong(ctx context.Context, ids []string) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Distinct("user_id").
		Where("user_id IN ? AND resolved_at IS NULL", ids).Pluck("user_id", &out).Error
	return out, err
}

// OpenReportedAmong implements biz.ModerationReadsStore.
func (s *Store) OpenReportedAmong(ctx context.Context, ids []string) ([]string, error) {
	out := []string{}
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Distinct("reported_id").
		Where("reported_id IN ? AND status = ?", ids, enum.ReportStatusOpen).Pluck("reported_id", &out).Error
	return out, err
}

// Snapshots implements biz.ModerationReadsStore.
func (s *Store) Snapshots(ctx context.Context, reportID string) ([]biz.ModerationSnapshot, error) {
	var rows []model.ReportSnapshot
	if err := dbtx.Conn(ctx, s.db).Where("report_id = ?", reportID).Order("created_at ASC").Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]biz.ModerationSnapshot, len(rows))
	for i, r := range rows {
		out[i] = biz.ModerationSnapshot{ID: r.ID, ReportID: r.ReportID, ProfileSnapshot: r.ProfileSnapshot, ChatSnapshot: r.ChatSnapshot, CreatedAt: r.CreatedAt}
	}
	return out, nil
}

// EvidenceCounts implements biz.ModerationReadsStore.
func (s *Store) EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error) {
	out := map[string]int{}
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

// FlagQueue implements biz.ModerationReadsStore: unresolved, urgent first ('URGENT' sorts after
// 'NORMAL'), then oldest.
func (s *Store) FlagQueue(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]biz.ModerationFlag, error) {
	q := dbtx.Conn(ctx, s.db).Where("resolved_at IS NULL")
	if typ != "" {
		q = q.Where("type = ?", string(typ))
	}
	return moderationFlags(q.Order("priority DESC, created_at ASC, id ASC").Offset(offset).Limit(limit))
}

// FlagByID implements biz.ModerationReadsStore.
func (s *Store) FlagByID(ctx context.Context, id string) (*biz.ModerationFlag, error) {
	f, err := dbtx.First[model.UserFlag](dbtx.Conn(ctx, s.db).Where("id = ?", id))
	if err != nil || f == nil {
		return nil, err
	}
	out := moderationFlag(*f)
	return &out, nil
}

// FlagsOf implements biz.ModerationReadsStore.
func (s *Store) FlagsOf(ctx context.Context, userID string, limit int) ([]biz.ModerationFlag, error) {
	return moderationFlags(dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("created_at DESC").Limit(limit))
}

// ResolveFlagByID implements biz.ModerationReadsStore.
func (s *Store) ResolveFlagByID(ctx context.Context, id, resolution string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("id = ? AND resolved_at IS NULL", id).
		Updates(map[string]any{"resolved_at": at, "resolution": resolution, "updated_at": at}).Error
}

// ModerationCounts implements biz.ModerationReadsStore (MOD-92).
func (s *Store) ModerationCounts(ctx context.Context) (biz.ModerationCounts, error) {
	c := biz.ModerationCounts{ReportsByStatus: map[enum.ReportStatus]int{}}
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
	var err error
	if c.AutoHidden, err = count(dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("type = ? AND resolved_at IS NULL", string(enum.UserFlagTypeAutoHidden))); err != nil {
		return c, err
	}
	if c.OpenFlags, err = count(dbtx.Conn(ctx, s.db).Model(&model.UserFlag{}).Where("resolved_at IS NULL")); err != nil {
		return c, err
	}
	var ts []*time.Time
	if err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("status IN ?", openReportStatuses).Order("created_at ASC").Limit(1).Pluck("created_at", &ts).Error; err != nil {
		return c, err
	}
	if len(ts) > 0 {
		c.OldestOpenReportAt = ts[0]
	}
	return c, nil
}
