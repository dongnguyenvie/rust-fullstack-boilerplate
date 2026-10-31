// Package port is what other modules may use of the moderation module: the ban list and the
// appeal offer of a refused sign-in (auth, ACC-70..73, MOD-81), the dashboard metrics and the
// sections of a member's detail page (admin). internal/app hands the Adapter to the consumers'
// interfaces.
package port

import (
	"context"
	"encoding/json"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/moderation/biz"
	"api/module/moderation/model"
	screeningbiz "api/module/moderation/screening/biz"
	verificationbiz "api/module/moderation/verification/biz"
)

// BanQuery is the identity of a sign-in the ban list is asked about.
type BanQuery = biz.BanQuery

// BanHit is the listed entry behind a hit.
type BanHit = biz.BanHit

// AppealOffer is what a refused sign-in says about appealing (MOD-81).
type AppealOffer = biz.AppealOffer

// Events published by the module (ENG-91).
const (
	TopicPhotoDecided          = model.TopicPhotoDecided
	TopicActionTaken           = model.TopicActionTaken
	TopicVerificationSubmitted = model.TopicVerificationSubmitted
	TopicVerificationDecided   = model.TopicVerificationDecided
)

// Adapter answers other modules from the moderation use cases.
type Adapter struct {
	svc        *biz.Service
	screenings *screeningbiz.PhotoScreenings
	outcome    *verificationbiz.VerificationOutcome
}

// New wraps the service and the screening and verification use cases other modules read.
func New(svc *biz.Service, screenings *screeningbiz.PhotoScreenings, outcome *verificationbiz.VerificationOutcome) *Adapter {
	return &Adapter{svc: svc, screenings: screenings, outcome: outcome}
}

// FindBan answers a sign-in: the oldest listed entry matching the email, subject or phone, nil
// when none (ACC-71).
func (a *Adapter) FindBan(ctx context.Context, q BanQuery) (*BanHit, error) {
	return a.svc.FindBan(ctx, q)
}

// IsBanned reports a ban-list hit.
func (a *Adapter) IsBanned(ctx context.Context, q BanQuery) (bool, error) {
	hit, err := a.svc.FindBan(ctx, q)
	return hit != nil, err
}

// OfferForUser is the appeal offer of the member's current sanction.
func (a *Adapter) OfferForUser(ctx context.Context, userID string) (AppealOffer, error) {
	return a.svc.OfferForUser(ctx, userID)
}

// OfferForBan is the appeal offer of a ban-list hit.
func (a *Adapter) OfferForBan(ctx context.Context, q BanQuery) (AppealOffer, error) {
	return a.svc.OfferForBan(ctx, q)
}

// EndSuspension ends a member's suspension if it ran out (a sign-in may call it lazily).
func (a *Adapter) EndSuspension(ctx context.Context, userID string) (bool, error) {
	return a.svc.EndSuspension(ctx, userID, "")
}

// Metrics is the dashboard metric source of reports and bans (the admin port's MetricSource).
func (a *Adapter) Metrics() Metrics { return Metrics{svc: a.svc} }

// Metrics counts REPORTS and BANS per day.
type Metrics struct{ svc *biz.Service }

var _ adminport.MetricSource = Metrics{}

// Metrics lists what Compute returns.
func (Metrics) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{enum.AdminMetricReports, enum.AdminMetricBans}
}

// Compute measures a day.
func (m Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	reports, bans, err := m.svc.DayCounts(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	return []adminport.MetricValue{
		{Metric: enum.AdminMetricReports, Value: float64(reports)},
		{Metric: enum.AdminMetricBans, Value: float64(bans)},
	}, nil
}

// Sections are the blocks of a member's detail page that moderation owns: the sanctions and the
// reports and flags against the member.
func (a *Adapter) Sections() []adminport.UserDetailSection {
	return []adminport.UserDetailSection{
		section{name: "sanctions", shape: []biz.Action{}, a: a},
		section{name: "reports", shape: biz.ReportsSectionData{}, a: a},
		section{name: "banList", shape: biz.OnBanListSection{}, a: a},
		section{name: "photoScreenings", shape: []PhotoScreening{}, a: a},
	}
}

type section struct {
	name  string
	shape any
	a     *Adapter
}

// Shape is the type of the section.
func (s section) Shape() any { return s.shape }

// Name is the key of the section.
func (s section) Name() string { return s.name }

// Load reads the section of the member.
func (s section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	switch s.name {
	case "sanctions":
		return s.a.svc.ModerationActions(ctx, userID)
	case "banList":
		return s.a.svc.OnBanList(ctx, userID)
	case "photoScreenings":
		return s.a.photoScreenings(ctx, userID)
	}
	return s.a.svc.ReportsSection(ctx, userID)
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

func (a *Adapter) photoScreenings(ctx context.Context, userID string) ([]PhotoScreening, error) {
	rows, err := a.screenings.Run(ctx, userID)
	out := make([]PhotoScreening, len(rows))
	for i, r := range rows {
		out[i] = PhotoScreening{PhotoID: r.PhotoID, Status: r.Status, Labels: r.Labels, TopConfidence: r.TopConfidence,
			Reason: r.Reason, ReviewedAt: r.ReviewedAt, CreatedAt: r.CreatedAt}
	}
	return out, err
}

// VerificationOutcome is the decision of a verification request (the push of NTF-27).
type VerificationOutcome = verificationbiz.Outcome

// VerificationOutcome reads one verification request; ok false when there is none.
func (a *Adapter) VerificationOutcome(ctx context.Context, id string) (VerificationOutcome, bool, error) {
	return a.outcome.Run(ctx, id)
}

// ReportedUserOf is the reported member of a report id (the admin member search by report id).
func (a *Adapter) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	return a.svc.ReportedUserOf(ctx, reportID)
}

// FlaggedUserIDs are members with an unresolved flag (the admin member search filter).
func (a *Adapter) FlaggedUserIDs(ctx context.Context) ([]string, error) {
	return a.svc.FlaggedUserIDs(ctx)
}

// OpenReportedUserIDs are members with an open report against them (the admin member search filter).
func (a *Adapter) OpenReportedUserIDs(ctx context.Context) ([]string, error) {
	return a.svc.OpenReportedUserIDs(ctx)
}
