package biz

import "context"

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
