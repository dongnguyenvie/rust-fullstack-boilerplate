// Package port is what other modules implement to feed the admin console: the dashboard metrics
// and the sections of a member's detail page. internal/app wires the providers (a no-op in
// internal/app/noop.go until a module is merged).
package port

import (
	"context"
	"time"

	"api/common/paging"
	"api/internal/enum"
)

// MetricDay is one business day (ADM-40): its date `YYYY-MM-DD` in the product zone and the UTC
// instants that bound it, end exclusive.
type MetricDay struct {
	Date  string
	Start time.Time
	End   time.Time
}

// MetricValue is one aggregate: Dimensions is empty for the metric's total (platform:IOS, ...).
type MetricValue struct {
	Metric     enum.AdminMetric
	Dimensions map[string]string
	Value      float64
}

// MetricSource computes the counts of the metrics a module owns. Demo members are left out.
type MetricSource interface {
	// Metrics lists what Compute returns; the nightly job replaces those rows of the day.
	Metrics() []enum.AdminMetric
	// Compute measures day. Snapshot metrics (DAU, WAU, MAU) are returned only when snapshots is
	// true: they can only be measured for the day that just ended (ADM-42).
	Compute(ctx context.Context, day MetricDay, snapshots bool) ([]MetricValue, error)
}

// UserSearch is the filter of adminUsers.
type UserSearch struct {
	Query         string
	Status        enum.MemberStatus
	Tier          enum.SubscriptionTier
	Flagged       *bool
	HasOpenReport *bool
	// CanSeePrivate is user:read_private: the email is shown whole and searchable.
	CanSeePrivate bool
	Page          paging.Input
}

// UserListItem is one row of the member search.
type UserListItem struct {
	ID            string            `json:"id"`
	Email         *string           `json:"email" doc:"Masked without user:read_private; null for a deleted account"`
	FirstName     *string           `json:"firstName"`
	Status        enum.MemberStatus `json:"status"`
	Deleted       bool              `json:"deleted"`
	CreatedAt     time.Time         `json:"createdAt"`
	Flagged       bool              `json:"flagged"`
	HasOpenReport bool              `json:"hasOpenReport"`
}

// UserDirectory is the member data the console searches (provided by the users module).
type UserDirectory interface {
	Search(ctx context.Context, q UserSearch) (paging.Page[UserListItem], error)
	// Exists reports a real (non-demo) member.
	Exists(ctx context.Context, userID string) (bool, error)
}

// UserDetailSection is one block of a member's detail page (account, profile, photos, reports,
// sanctions, sessions, ...), provided by the module that owns the data.
type UserDetailSection interface {
	// Name is the key of the section in the response.
	Name() string
	// Shape is a zero value of what Load returns: the OpenAPI schema of the section is built from
	// its type, so every section is a named component the clients can type.
	Shape() any
	Load(ctx context.Context, userID string, canSeePrivate bool) (any, error)
}
