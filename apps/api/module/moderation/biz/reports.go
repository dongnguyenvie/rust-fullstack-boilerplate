package biz

import (
	"context"
	"slices"
	"time"

	"api/internal/enum"
	"api/module/moderation/model"
	safetyport "api/module/safety/port"
)

// Reports are the reports and their evidence, which safety files and owns; moderation reads the
// queues from them and closes them. With the ctx of a decision the writes join its transaction
// (MOD-17, MOD-31).
type Reports interface {
	ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]safetyport.ModerationReport, error)
	Report(ctx context.Context, id string) (*safetyport.ModerationReport, error)
	ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]safetyport.ModerationReport, error)
	// ReportsAbout are, for each member, its newest perMember reports, newest first.
	ReportsAbout(ctx context.Context, userIDs []string, perMember int) ([]safetyport.ModerationReport, error)
	ReportsBy(ctx context.Context, reporterID string, limit int) ([]safetyport.ModerationReport, error)
	OpenReportsOfTarget(ctx context.Context, reportedID string) ([]safetyport.ModerationReport, error)
	CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error
	CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error)
	CountOpenReports(ctx context.Context, reportedID string) (int, error)
	TargetStats(ctx context.Context, ids []string) (map[string]safetyport.ModerationTargetStat, error)
	ReportersBetween(ctx context.Context, start, end time.Time) ([]string, error)
	ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
	FlaggedAmong(ctx context.Context, ids []string) ([]string, error)
	OpenReportedAmong(ctx context.Context, ids []string) ([]string, error)
	Snapshots(ctx context.Context, reportID string) ([]safetyport.ModerationSnapshot, error)
	EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error)
	Counts(ctx context.Context) (safetyport.ModerationCounts, error)
}

func isOpenReport(s enum.ReportStatus) bool { return slices.Contains(model.OpenReportStatuses, s) }

// ReportItem is a report in the queue (MOD-13..15).
type ReportItem struct {
	ID               string
	ReporterID       string
	ReportedID       string
	Reasons          []string
	Details          *string
	Context          enum.ReportContext
	ConversationID   *string
	Status           enum.ReportStatus
	Priority         enum.ModerationPriority
	LowTrust         bool
	Resolution       *string
	ResolvedBy       *string
	ResolvedAt       *time.Time
	CreatedAt        time.Time
	TargetAutoHidden bool
	TargetOpenReport int
	TargetStatus     string
	TargetFirstName  *string
	Claim            *Claim
}

// reportItems renders reports for the queue: one batch each for the targets' stats, account
// states and the live claims.
type reportItems struct {
	claims *Claims
	d      Deps
}

func newReportItems(store ClaimsStore, d Deps) reportItems {
	return reportItems{claims: NewClaims(store, d), d: d}
}

func (r reportItems) of(ctx context.Context, rows []safetyport.ModerationReport) ([]ReportItem, error) {
	if len(rows) == 0 {
		return []ReportItem{}, nil
	}
	targetIDs := make([]string, len(rows))
	reportIDs := make([]string, len(rows))
	for i, row := range rows {
		targetIDs[i], reportIDs[i] = row.ReportedID, row.ID
	}
	stats, err := r.d.Reports.TargetStats(ctx, targetIDs)
	if err != nil {
		return nil, err
	}
	states, err := r.d.Accounts.States(ctx, targetIDs)
	if err != nil {
		return nil, err
	}
	claims, err := r.claims.ClaimsFor(ctx, enum.QueueItemTypeReport, reportIDs)
	if err != nil {
		return nil, err
	}
	out := make([]ReportItem, len(rows))
	for i, row := range rows {
		st := states[row.ReportedID]
		status := "UNKNOWN"
		if st.Exists {
			status = string(st.Status)
		}
		item := ReportItem{ID: row.ID, ReporterID: row.ReporterID, ReportedID: row.ReportedID, Reasons: row.Reasons, Details: row.Details,
			Context: row.Context, ConversationID: row.ConversationID, Status: row.Status, Priority: row.Priority, LowTrust: row.IsLowTrust,
			Resolution: row.Resolution, ResolvedBy: row.ResolvedByID, ResolvedAt: row.ResolvedAt, CreatedAt: row.CreatedAt,
			TargetAutoHidden: stats[row.ReportedID].AutoHidden, TargetOpenReport: stats[row.ReportedID].OpenReports, TargetStatus: status, TargetFirstName: st.FirstName}
		if c, ok := claims[row.ID]; ok {
			item.Claim = &c
		}
		out[i] = item
	}
	return out, nil
}

// one renders a single report.
func (r reportItems) one(ctx context.Context, row safetyport.ModerationReport) (ReportItem, error) {
	items, err := r.of(ctx, []safetyport.ModerationReport{row})
	if err != nil {
		return ReportItem{}, err
	}
	return items[0], nil
}

// ReportSummary is a report on a member as the appeal queue and the member page show it (MOD-84).
type ReportSummary struct {
	ID            string
	Reasons       []string
	Details       *string
	Status        enum.ReportStatus
	Resolution    *string
	EvidenceCount int
	CreatedAt     time.Time
}

// summaries renders reports with their evidence counts (one batch for every report).
func summaries(ctx context.Context, d Deps, rows []safetyport.ModerationReport) ([]ReportSummary, error) {
	ids := make([]string, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	counts, err := d.Reports.EvidenceCounts(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]ReportSummary, len(rows))
	for i, r := range rows {
		out[i] = ReportSummary{ID: r.ID, Reasons: r.Reasons, Details: r.Details, Status: r.Status, Resolution: r.Resolution, EvidenceCount: counts[r.ID], CreatedAt: r.CreatedAt}
	}
	return out, nil
}
