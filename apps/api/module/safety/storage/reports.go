package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/safety/model"
)

func statuses(in []enum.ReportStatus) []string {
	out := make([]string, len(in))
	for i, s := range in {
		out[i] = string(s)
	}
	return out
}

// OpenReport is the reporter's open report of the reported member created since.
func (s *Store) OpenReport(ctx context.Context, reporterID, reportedID string, since time.Time) (*model.Report, error) {
	return dbtx.First[model.Report](dbtx.Conn(ctx, s.db).Where("reporter_id = ? AND reported_id = ? AND status IN ? AND created_at >= ?",
		reporterID, reportedID, statuses(model.OpenReportStatuses), since).Order("created_at DESC"))
}

// CreateReport inserts the report.
func (s *Store) CreateReport(ctx context.Context, r *model.Report) error {
	return dbtx.Conn(ctx, s.db).Create(r).Error
}

// UpdateReport saves what a merged filing changes.
func (s *Store) UpdateReport(ctx context.Context, r *model.Report) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("id = ?", r.ID).Updates(map[string]any{
		"reasons": r.Reasons, "details": r.Details, "conversation_id": r.ConversationID,
		"priority": r.Priority, "updated_at": r.UpdatedAt,
	}).Error
}

// CreateSnapshot inserts the evidence of a filing.
func (s *Store) CreateSnapshot(ctx context.Context, r *model.ReportSnapshot) error {
	return dbtx.Conn(ctx, s.db).Create(r).Error
}

// DismissedAsNotAViolation counts the reporter's reports dismissed as NOT_A_VIOLATION since.
func (s *Store) DismissedAsNotAViolation(ctx context.Context, reporterID string, since time.Time) (int, error) {
	return count(dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("reporter_id = ? AND resolution = ? AND resolved_at >= ?",
		reporterID, enum.ReportResolutionNotAViolation, since))
}

// TrustedOpenReporters counts distinct reporters of open, trusted, not-dismissed reports since.
func (s *Store) TrustedOpenReporters(ctx context.Context, reportedID string, since time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Report{}).
		Where("reported_id = ? AND status IN ? AND is_low_trust = false AND created_at >= ? AND (resolution IS NULL OR resolution <> ?)",
			reportedID, statuses(model.OpenReportStatuses), since, enum.ReportResolutionNotAViolation).
		Distinct("reporter_id").Count(&n).Error
	return int(n), err
}

// RaiseOpenReportsToUrgent sets every open report of the member to URGENT.
func (s *Store) RaiseOpenReportsToUrgent(ctx context.Context, reportedID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Report{}).Where("reported_id = ? AND status IN ?", reportedID, statuses(model.OpenReportStatuses)).
		Updates(map[string]any{"priority": enum.ModerationPriorityUrgent, "updated_at": at}).Error
}
