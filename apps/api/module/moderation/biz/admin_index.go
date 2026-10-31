package biz

import (
	"context"

	"api/module/moderation/model"
)

// indexStore answers the member search filters of the admin console that moderation owns
// (ADM-8): search by report id, flagged members and members with an open report.
type indexStore interface {
	// ReportedUserOf is the reported member of a report; ok false without such a report.
	ReportedUserOf(ctx context.Context, reportID string) (userID string, ok bool, err error)
	// FlaggedUserIDs are members with an unresolved flag.
	FlaggedUserIDs(ctx context.Context) ([]string, error)
	// OpenReportedUserIDs are members with an OPEN report against them.
	OpenReportedUserIDs(ctx context.Context) ([]string, error)
}

// ReportedUserOf is the reported member of a report id (the admin search by report id).
func (s *Service) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	return s.Store.ReportedUserOf(ctx, reportID)
}

// FlaggedUserIDs are members with an unresolved flag (the admin "flagged" filter).
func (s *Service) FlaggedUserIDs(ctx context.Context) ([]string, error) {
	return s.Store.FlaggedUserIDs(ctx)
}

// OpenReportedUserIDs are members with an open report against them (the admin filter).
func (s *Service) OpenReportedUserIDs(ctx context.Context) ([]string, error) {
	return s.Store.OpenReportedUserIDs(ctx)
}

// VerificationOutcome is the decision of a verification request (the push of NTF-27).
type VerificationOutcome struct {
	UserID string
	// Decided is true once the request was approved or rejected.
	Decided  bool
	Approved bool
}

// VerificationOutcome reads one request; ok false when there is none.
func (s *Service) VerificationOutcome(ctx context.Context, id string) (VerificationOutcome, bool, error) {
	v, err := s.Store.VerificationByID(ctx, id)
	if err != nil || v == nil {
		return VerificationOutcome{}, false, err
	}
	return VerificationOutcome{
		UserID:   v.UserID,
		Decided:  v.Status == model.VerificationApproved || v.Status == model.VerificationRejected,
		Approved: v.Status == model.VerificationApproved,
	}, true, nil
}
