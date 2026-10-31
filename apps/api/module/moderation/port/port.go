// Package port is what other modules may use of the moderation module: the ban list and the
// appeal offer of a refused sign-in (auth, ACC-70..73, MOD-81), the dashboard metrics and the
// sections of a member's detail page (admin) and the report id of the admin member search (users). internal/app hands the Adapter to the consumers'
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
	TopicActionTaken = model.TopicActionTaken
)

// VerificationOutcome and TopicVerificationDecided are kept only so notifications still builds:
// selfie verification is gone, so nothing publishes the topic and no outcome exists.
// TODO(BP-1.11): notifications drops its verification push (NTF-27); then delete both, the
// VerificationOutcome method of the Adapter and the Verifications provider (BP-1.13 wiring).
type VerificationOutcome struct {
	UserID   string
	Decided  bool
	Approved bool
}

// TopicVerificationDecided is never published (see VerificationOutcome).
const TopicVerificationDecided = "moderation.verificationDecided"

// ReportIndex is the report id search of the admin member search (ADM-8).
type ReportIndex interface {
	ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
}

// Cases are the use cases the Adapter answers from.
type Cases struct {
	FindBan       *biz.FindBan
	Offers        *biz.AppealOffers
	EndSuspension *biz.EndSuspension
	DayCounts     *biz.DayCounts
	Reports       ReportIndex
	// Sections are the blocks of a member's detail page (transport/http renders them).
	Sections []adminport.UserDetailSection
}

// Adapter answers other modules from the moderation use cases.
type Adapter struct{ c Cases }

// New wraps the use cases.
func New(c Cases) *Adapter { return &Adapter{c: c} }

// FindBan answers a sign-in: the oldest listed entry matching the email, subject or phone, nil
// when none (ACC-71).
func (a *Adapter) FindBan(ctx context.Context, q BanQuery) (*BanHit, error) {
	return a.c.FindBan.Run(ctx, q)
}

// IsBanned reports a ban-list hit.
func (a *Adapter) IsBanned(ctx context.Context, q BanQuery) (bool, error) {
	hit, err := a.c.FindBan.Run(ctx, q)
	return hit != nil, err
}

// OfferForUser is the appeal offer of the member's current sanction.
func (a *Adapter) OfferForUser(ctx context.Context, userID string) (AppealOffer, error) {
	return a.c.Offers.ForUser(ctx, userID)
}

// OfferForBan is the appeal offer of a ban-list hit.
func (a *Adapter) OfferForBan(ctx context.Context, q BanQuery) (AppealOffer, error) {
	return a.c.Offers.ForBan(ctx, q)
}

// EndSuspension ends a member's suspension if it ran out (a sign-in may call it lazily).
func (a *Adapter) EndSuspension(ctx context.Context, userID string) (bool, error) {
	return a.c.EndSuspension.Run(ctx, userID, "")
}

// Sections are the blocks of a member's detail page that moderation owns: the sanctions, the
// reports and flags, and the ban list.
func (a *Adapter) Sections() []adminport.UserDetailSection { return a.c.Sections }

// VerificationOutcome finds no request: selfie verification is gone (see the type).
func (a *Adapter) VerificationOutcome(context.Context, string) (VerificationOutcome, bool, error) {
	return VerificationOutcome{}, false, nil
}

// ReportedUserOf is the reported member of a report id (the admin member search by report id).
func (a *Adapter) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	return a.c.Reports.ReportedUserOf(ctx, reportID)
}

// Metrics is the dashboard metric source of reports and bans (the admin port's MetricSource).
func (a *Adapter) Metrics() Metrics { return Metrics{counts: a.c.DayCounts} }

// Metrics counts REPORTS and BANS per day.
type Metrics struct{ counts *biz.DayCounts }

var _ adminport.MetricSource = Metrics{}

// Metrics lists what Compute returns.
func (Metrics) Metrics() []enum.AdminMetric {
	return []enum.AdminMetric{enum.AdminMetricReports, enum.AdminMetricBans}
}

// Compute measures a day.
func (m Metrics) Compute(ctx context.Context, day adminport.MetricDay, _ bool) ([]adminport.MetricValue, error) {
	reports, bans, err := m.counts.Run(ctx, day.Start, day.End)
	if err != nil {
		return nil, err
	}
	return []adminport.MetricValue{
		{Metric: enum.AdminMetricReports, Value: float64(reports)},
		{Metric: enum.AdminMetricBans, Value: float64(bans)},
	}, nil
}
