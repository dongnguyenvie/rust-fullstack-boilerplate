package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
)

// ModerationReport is a report as the moderation queues read it.
type ModerationReport struct {
	ID             string
	ReporterID     string
	ReportedID     string
	Reasons        []string
	Details        *string
	Context        enum.ReportContext
	ConversationID *string
	Status         enum.ReportStatus
	Priority       enum.ModerationPriority
	IsLowTrust     bool
	Resolution     *string
	ResolvedByID   *string
	ResolvedAt     *time.Time
	CreatedAt      time.Time
}

// ModerationFlag is an automatic flag as the moderation flag queue reads it.
type ModerationFlag struct {
	ID         string
	UserID     string
	Type       enum.UserFlagType
	Priority   enum.ModerationPriority
	Details    json.RawMessage
	Resolution *string
	CreatedAt  time.Time
	ResolvedAt *time.Time
}

// ModerationSnapshot is the evidence of a report (SAF-34).
type ModerationSnapshot struct {
	ID              string
	ReportID        string
	ProfileSnapshot json.RawMessage
	ChatSnapshot    json.RawMessage
	CreatedAt       time.Time
}

// ModerationTargetStat is what the report queue shows of a reported member.
type ModerationTargetStat struct {
	OpenReports int
	AutoHidden  bool
}

// ModerationCounts are the report and flag numbers of the moderation home (MOD-92).
type ModerationCounts struct {
	ReportsByStatus    map[enum.ReportStatus]int
	OldestOpenReportAt *time.Time
	AutoHidden         int
	OpenFlags          int
}

// ModerationReadsStore is what the moderation reads need from storage.
type ModerationReadsStore interface {
	ResolveFlagStore
	ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]ModerationReport, error)
	ReportByID(ctx context.Context, id string) (*ModerationReport, error)
	ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]ModerationReport, error)
	ReportsAboutMembers(ctx context.Context, userIDs []string, perMember int) ([]ModerationReport, error)
	ReportsBy(ctx context.Context, reporterID string, limit int) ([]ModerationReport, error)
	OpenReportsOfTarget(ctx context.Context, reportedID string) ([]ModerationReport, error)
	CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error
	CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error)
	CountOpenReports(ctx context.Context, reportedID string) (int, error)
	TargetStats(ctx context.Context, ids []string) (map[string]ModerationTargetStat, error)
	ReportersBetween(ctx context.Context, start, end time.Time) ([]string, error)
	ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
	FlaggedAmong(ctx context.Context, ids []string) ([]string, error)
	OpenReportedAmong(ctx context.Context, ids []string) ([]string, error)
	Snapshots(ctx context.Context, reportID string) ([]ModerationSnapshot, error)
	EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error)
	FlagQueue(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]ModerationFlag, error)
	FlagByID(ctx context.Context, id string) (*ModerationFlag, error)
	FlagsOf(ctx context.Context, userID string, limit int) ([]ModerationFlag, error)
	ResolveFlagByID(ctx context.Context, id, resolution string, at time.Time) error
	ModerationCounts(ctx context.Context) (ModerationCounts, error)
}

// ModerationReads answers the moderation module's reads and writes of reports, report_snapshots
// and user_flags (the safety port ModerationReads): the report and flag queues, a case page,
// the resolution of reports and flags, the admin member search and the dashboard (MOD-12..39,
// MOD-92). Every call made with the ctx of a moderation transaction joins it (common/dbtx).
type ModerationReads struct{ store ModerationReadsStore }

// NewModerationReads returns the reads.
func NewModerationReads(store ModerationReadsStore) *ModerationReads {
	return &ModerationReads{store: store}
}

// ReportQueue implements port.ModerationReads.
func (r *ModerationReads) ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]ModerationReport, error) {
	return r.store.ReportQueue(ctx, statuses, reason, offset, limit)
}

// Report implements port.ModerationReads.
func (r *ModerationReads) Report(ctx context.Context, id string) (*ModerationReport, error) {
	return r.store.ReportByID(ctx, id)
}

// ReportsOfTarget implements port.ModerationReads.
func (r *ModerationReads) ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]ModerationReport, error) {
	return r.store.ReportsOfTarget(ctx, reportedID, exceptID, limit)
}

// ReportsAbout implements port.ModerationReads.
func (r *ModerationReads) ReportsAbout(ctx context.Context, userIDs []string, perMember int) ([]ModerationReport, error) {
	if len(userIDs) == 0 {
		return nil, nil
	}
	return r.store.ReportsAboutMembers(ctx, userIDs, perMember)
}

// ReportsBy implements port.ModerationReads.
func (r *ModerationReads) ReportsBy(ctx context.Context, reporterID string, limit int) ([]ModerationReport, error) {
	return r.store.ReportsBy(ctx, reporterID, limit)
}

// OpenReportsOfTarget implements port.ModerationReads.
func (r *ModerationReads) OpenReportsOfTarget(ctx context.Context, reportedID string) ([]ModerationReport, error) {
	return r.store.OpenReportsOfTarget(ctx, reportedID)
}

// CloseReports implements port.ModerationReads.
func (r *ModerationReads) CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error {
	if len(ids) == 0 {
		return nil
	}
	return r.store.CloseReports(ctx, ids, status, resolution, actorID, at)
}

// CloseReport implements port.ModerationReads.
func (r *ModerationReads) CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error) {
	return r.store.CloseReport(ctx, id, status, resolution, actorID, at)
}

// CountOpenReports implements port.ModerationReads.
func (r *ModerationReads) CountOpenReports(ctx context.Context, reportedID string) (int, error) {
	return r.store.CountOpenReports(ctx, reportedID)
}

// TargetStats implements port.ModerationReads.
func (r *ModerationReads) TargetStats(ctx context.Context, ids []string) (map[string]ModerationTargetStat, error) {
	if len(ids) == 0 {
		return map[string]ModerationTargetStat{}, nil
	}
	return r.store.TargetStats(ctx, ids)
}

// ReportersBetween implements port.ModerationReads.
func (r *ModerationReads) ReportersBetween(ctx context.Context, start, end time.Time) ([]string, error) {
	return r.store.ReportersBetween(ctx, start, end)
}

// ReportedUserOf implements port.ModerationReads.
func (r *ModerationReads) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	return r.store.ReportedUserOf(ctx, reportID)
}

// FlaggedAmong implements port.ModerationReads.
func (r *ModerationReads) FlaggedAmong(ctx context.Context, ids []string) ([]string, error) {
	return r.store.FlaggedAmong(ctx, ids)
}

// OpenReportedAmong implements port.ModerationReads.
func (r *ModerationReads) OpenReportedAmong(ctx context.Context, ids []string) ([]string, error) {
	return r.store.OpenReportedAmong(ctx, ids)
}

// Snapshots implements port.ModerationReads.
func (r *ModerationReads) Snapshots(ctx context.Context, reportID string) ([]ModerationSnapshot, error) {
	return r.store.Snapshots(ctx, reportID)
}

// EvidenceCounts implements port.ModerationReads.
func (r *ModerationReads) EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error) {
	if len(reportIDs) == 0 {
		return map[string]int{}, nil
	}
	return r.store.EvidenceCounts(ctx, reportIDs)
}

// FlagQueue implements port.ModerationReads.
func (r *ModerationReads) FlagQueue(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]ModerationFlag, error) {
	return r.store.FlagQueue(ctx, typ, offset, limit)
}

// Flag implements port.ModerationReads.
func (r *ModerationReads) Flag(ctx context.Context, id string) (*ModerationFlag, error) {
	return r.store.FlagByID(ctx, id)
}

// FlagsOf implements port.ModerationReads.
func (r *ModerationReads) FlagsOf(ctx context.Context, userID string, limit int) ([]ModerationFlag, error) {
	return r.store.FlagsOf(ctx, userID, limit)
}

// ResolveFlag implements port.ModerationReads.
func (r *ModerationReads) ResolveFlag(ctx context.Context, id, resolution string, at time.Time) error {
	return r.store.ResolveFlagByID(ctx, id, resolution, at)
}

// ResolveAutoHide implements port.ModerationReads.
func (r *ModerationReads) ResolveAutoHide(ctx context.Context, userID, resolution string, at time.Time) error {
	_, err := r.store.ResolveFlag(ctx, userID, enum.UserFlagTypeAutoHidden, resolution, at)
	return err
}

// Counts implements port.ModerationReads.
func (r *ModerationReads) Counts(ctx context.Context) (ModerationCounts, error) {
	return r.store.ModerationCounts(ctx)
}
