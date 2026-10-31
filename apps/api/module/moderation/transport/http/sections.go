package http

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/moderation/biz"
	screeningbiz "api/module/moderation/screening/biz"
)

// ReportsSectionData is the "reports" block of a member's detail page: reports and flags against them.
type ReportsSectionData struct {
	Reports []AppealReport `json:"reports" doc:"Reports against the member"`
	Made    []ReportMade   `json:"made" doc:"Reports the member filed"`
	Flags   []FlagItem     `json:"flags"`
}

// ReportMade is a report the member filed against someone else.
type ReportMade struct {
	ID          string            `json:"id"`
	OtherUserID string            `json:"otherUserId" doc:"The reported member"`
	Reasons     []string          `json:"reasons"`
	Status      enum.ReportStatus `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Resolution  *string           `json:"resolution"`
	CreatedAt   time.Time         `json:"createdAt"`
	ResolvedAt  *time.Time        `json:"resolvedAt"`
}

// OnBanListSection is the "banList" block of a member's detail page.
type OnBanListSection struct {
	OnBanList bool `json:"onBanList" doc:"The member's email, phone or sign-in subject is on the ban list"`
}

// PhotoScreening is the newest screening of one profile photo (the "photoScreenings" section).
type PhotoScreening struct {
	PhotoID       string                 `json:"photoId"`
	Status        enum.PhotoReviewStatus `json:"status" enum:"SCREENING,NEEDS_REVIEW,APPROVED,REJECTED"`
	Labels        json.RawMessage        `json:"labels" type:"array" nullable:"true" doc:"Labels with confidence, as stored by the screening step"`
	TopConfidence *float64               `json:"topConfidence"`
	Reason        *string                `json:"reason"`
	ReviewedAt    *time.Time             `json:"reviewedAt"`
	CreatedAt     time.Time              `json:"createdAt"`
}

func reportsSectionOf(v biz.ReportsSectionView) ReportsSectionData {
	return ReportsSectionData{Reports: listOf(v.Reports, appealReportOf), Flags: listOf(v.Flags, flagItemOf), Made: listOf(v.Made, func(r biz.ReportMade) ReportMade {
		return ReportMade{ID: r.ID, OtherUserID: r.OtherUserID, Reasons: r.Reasons, Status: r.Status, Resolution: r.Resolution, CreatedAt: r.CreatedAt, ResolvedAt: r.ResolvedAt}
	})}
}

func photoScreeningOf(r screeningbiz.PhotoScreeningView) PhotoScreening {
	return PhotoScreening{PhotoID: r.PhotoID, Status: r.Status, Labels: r.Labels, TopConfidence: r.TopConfidence, Reason: r.Reason, ReviewedAt: r.ReviewedAt, CreatedAt: r.CreatedAt}
}

// section is one block of the admin member page.
type section struct {
	name  string
	shape any
	load  func(ctx context.Context, userID string) (any, error)
}

// Name is the key of the section.
func (s section) Name() string { return s.name }

// Shape is the type of the section.
func (s section) Shape() any { return s.shape }

// Load reads the section of the member.
func (s section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	return s.load(ctx, userID)
}

// Sections are the blocks of a member's detail page that moderation owns (the admin port's
// UserDetailSection): the sanctions, the reports and flags, the ban list and the photo
// screenings.
func Sections(store biz.Store, d biz.Deps, screenings *screeningbiz.PhotoScreenings) []adminport.UserDetailSection {
	actions, reports, banList := biz.NewModerationActions(store, d), biz.NewReportsSection(store, d), biz.NewOnBanList(store, d)
	return []adminport.UserDetailSection{
		section{name: "sanctions", shape: []Action{}, load: func(ctx context.Context, userID string) (any, error) {
			a, err := actions.Run(ctx, userID)
			return listOf(a, actionOf), err
		}},
		section{name: "reports", shape: ReportsSectionData{}, load: func(ctx context.Context, userID string) (any, error) {
			v, err := reports.Run(ctx, userID)
			return reportsSectionOf(v), err
		}},
		section{name: "banList", shape: OnBanListSection{}, load: func(ctx context.Context, userID string) (any, error) {
			on, err := banList.Run(ctx, userID)
			return OnBanListSection{OnBanList: on}, err
		}},
		section{name: "photoScreenings", shape: []PhotoScreening{}, load: func(ctx context.Context, userID string) (any, error) {
			rows, err := screenings.Run(ctx, userID)
			return listOf(rows, photoScreeningOf), err
		}},
	}
}
