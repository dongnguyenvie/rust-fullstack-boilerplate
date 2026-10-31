package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// ReportMade is a report the member filed against someone else.
type ReportMade struct {
	ID          string
	OtherUserID string
	Reasons     []string
	Status      enum.ReportStatus
	Resolution  *string
	CreatedAt   time.Time
	ResolvedAt  *time.Time
}

// ReportsSectionView is the "reports" block of a member's detail page.
type ReportsSectionView struct {
	// Reports are against the member, Made are the ones the member filed.
	Reports []ReportSummary
	Made    []ReportMade
	Flags   []FlagItem
}

// ReportsSection lists the reports (newest 50) by and against a member and the flags on them.
type ReportsSection struct{ d Deps }

// NewReportsSection returns the use case.
func NewReportsSection(_ Store, d Deps) *ReportsSection { return &ReportsSection{d: d} }

// Run reads the section.
func (u *ReportsSection) Run(ctx context.Context, userID string) (ReportsSectionView, error) {
	about, err := u.d.Reports.ReportsAbout(ctx, []string{userID}, 50)
	if err != nil {
		return ReportsSectionView{}, err
	}
	var out ReportsSectionView
	if out.Reports, err = summaries(ctx, u.d, about); err != nil {
		return ReportsSectionView{}, err
	}
	made, err := u.d.Reports.ReportsBy(ctx, userID, 50)
	if err != nil {
		return ReportsSectionView{}, err
	}
	out.Made = make([]ReportMade, len(made))
	for i, r := range made {
		out.Made[i] = ReportMade{ID: r.ID, OtherUserID: r.ReportedID, Reasons: r.Reasons, Status: r.Status, Resolution: r.Resolution, CreatedAt: r.CreatedAt, ResolvedAt: r.ResolvedAt}
	}
	flags, err := u.d.Flags.FlagsOf(ctx, userID, 50)
	if err != nil {
		return ReportsSectionView{}, err
	}
	out.Flags, err = flagItems(ctx, u.d, flags)
	return out, err
}
