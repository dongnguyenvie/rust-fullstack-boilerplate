// Package port is what other modules may use of the moderation module: the ban list and the
// appeal offer of a refused sign-in (auth, ACC-70..73, MOD-81), the dashboard metrics and the
// sections of a member's detail page (admin). internal/app hands the Adapter to the consumers'
// interfaces.
package port

import (
	"context"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/moderation/biz"
	"api/module/moderation/model"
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
type Adapter struct{ svc *biz.Service }

// New wraps the service.
func New(svc *biz.Service) *Adapter { return &Adapter{svc: svc} }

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
		section{name: "sanctions", shape: []biz.Action{}, svc: a.svc},
		section{name: "reports", shape: biz.ReportsSectionData{}, svc: a.svc},
		section{name: "banList", shape: biz.OnBanListSection{}, svc: a.svc},
		section{name: "photoScreenings", shape: []biz.PhotoScreening{}, svc: a.svc},
	}
}

type section struct {
	name  string
	shape any
	svc   *biz.Service
}

// Shape is the type of the section.
func (s section) Shape() any { return s.shape }

// Name is the key of the section.
func (s section) Name() string { return s.name }

// Load reads the section of the member.
func (s section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	switch s.name {
	case "sanctions":
		return s.svc.ModerationActions(ctx, userID)
	case "banList":
		return s.svc.OnBanList(ctx, userID)
	case "photoScreenings":
		return s.svc.PhotoScreenings(ctx, userID)
	}
	return s.svc.ReportsSection(ctx, userID)
}

// VerificationOutcome is the decision of a verification request (the push of NTF-27).
type VerificationOutcome = biz.VerificationOutcome

// VerificationOutcome reads one verification request; ok false when there is none.
func (a *Adapter) VerificationOutcome(ctx context.Context, id string) (VerificationOutcome, bool, error) {
	return a.svc.VerificationOutcome(ctx, id)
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
