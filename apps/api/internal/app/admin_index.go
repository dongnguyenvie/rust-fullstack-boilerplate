package app

import (
	"context"

	"api/internal/enum"
)

// adminUserIndex is the member search index of users (ADM-8): subscriptions answers the tier
// filter, moderation the report id, flagged and open-report filters.
type adminUserIndex struct {
	paid interface {
		PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier) ([]string, error)
	}
	moderation interface {
		ReportedUserOf(ctx context.Context, reportID string) (string, bool, error)
		FlaggedUserIDs(ctx context.Context) ([]string, error)
		OpenReportedUserIDs(ctx context.Context) ([]string, error)
	}
}

func (a adminUserIndex) PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier) ([]string, error) {
	return a.paid.PaidUserIDs(ctx, tier)
}

func (a adminUserIndex) ReportedUserOf(ctx context.Context, reportID string) (string, bool, error) {
	return a.moderation.ReportedUserOf(ctx, reportID)
}

func (a adminUserIndex) FlaggedUserIDs(ctx context.Context) ([]string, error) {
	return a.moderation.FlaggedUserIDs(ctx)
}

func (a adminUserIndex) OpenReportedUserIDs(ctx context.Context) ([]string, error) {
	return a.moderation.OpenReportedUserIDs(ctx)
}
