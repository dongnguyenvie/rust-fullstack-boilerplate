package port

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/safety/biz"
)

// ModerationReport is a report as the moderation queues read it.
type ModerationReport = biz.ModerationReport

// ModerationFlag is an automatic flag as the moderation flag queue reads it.
type ModerationFlag = biz.ModerationFlag

// ModerationSnapshot is the evidence of a report.
type ModerationSnapshot = biz.ModerationSnapshot

// ModerationTargetStat is what the report queue shows of a reported member.
type ModerationTargetStat = biz.ModerationTargetStat

// ModerationCounts are the report and flag numbers of the moderation home (MOD-92).
type ModerationCounts = biz.ModerationCounts

// ModerationReads answers the moderation module's reads and writes of reports, report_snapshots
// and user_flags (MOD-12..39, MOD-92). Every call made with the ctx of a moderation transaction
// joins it (common/dbtx), so a sanction closes the reports with it (MOD-17, MOD-31).
type ModerationReads interface {
	// ReportQueue are the reports of statuses (and reason when set): targets with an open
	// AUTO_HIDDEN flag first, then urgent, then the target's open reports, low-trust last, oldest
	// first (MOD-31); limit rows from offset.
	ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]ModerationReport, error)
	// Report is one report, nil when there is none.
	Report(ctx context.Context, id string) (*ModerationReport, error)
	// ReportsOfTarget are the other reports against reportedID, newest first.
	ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]ModerationReport, error)
	// ReportsAbout are, for each of userIDs, its newest perMember reports, newest first.
	ReportsAbout(ctx context.Context, userIDs []string, perMember int) ([]ModerationReport, error)
	// ReportsBy are the reports reporterID filed, newest first.
	ReportsBy(ctx context.Context, reporterID string, limit int) ([]ModerationReport, error)
	// OpenReportsOfTarget are the OPEN and IN_REVIEW reports against reportedID.
	OpenReportsOfTarget(ctx context.Context, reportedID string) ([]ModerationReport, error)
	// CloseReports closes the reports ids with status and resolution.
	CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error
	// CloseReport closes one open report; false when it was no longer open.
	CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error)
	// CountOpenReports counts the OPEN and IN_REVIEW reports against reportedID.
	CountOpenReports(ctx context.Context, reportedID string) (int, error)
	// TargetStats are, by member id, the open-report count and an open AUTO_HIDDEN flag.
	TargetStats(ctx context.Context, ids []string) (map[string]ModerationTargetStat, error)
	// ReportersBetween are the reporters of the reports filed in [start, end), one per report.
	ReportersBetween(ctx context.Context, start, end time.Time) ([]string, error)
	// ReportedUserOf is the reported member of a report; ok false without such a report.
	ReportedUserOf(ctx context.Context, reportID string) (userID string, ok bool, err error)
	// FlaggedAmong are the ids of ids with an unresolved flag.
	FlaggedAmong(ctx context.Context, ids []string) ([]string, error)
	// OpenReportedAmong are the ids of ids with an OPEN report against them.
	OpenReportedAmong(ctx context.Context, ids []string) ([]string, error)
	// Snapshots are the evidence of a report, oldest first.
	Snapshots(ctx context.Context, reportID string) ([]ModerationSnapshot, error)
	// EvidenceCounts are the snapshot counts by report id.
	EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error)
	// FlagQueue are the unresolved flags (of typ when set), urgent first, then oldest.
	FlagQueue(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]ModerationFlag, error)
	// Flag is one flag, nil when there is none.
	Flag(ctx context.Context, id string) (*ModerationFlag, error)
	// FlagsOf are the flags of a member, newest first.
	FlagsOf(ctx context.Context, userID string, limit int) ([]ModerationFlag, error)
	// ResolveFlag closes one open flag with resolution.
	ResolveFlag(ctx context.Context, id, resolution string, at time.Time) error
	// ResolveAutoHide closes the member's open AUTO_HIDDEN flag with resolution.
	ResolveAutoHide(ctx context.Context, userID, resolution string, at time.Time) error
	// Counts are the report and flag numbers of the moderation home.
	Counts(ctx context.Context) (ModerationCounts, error)
}
