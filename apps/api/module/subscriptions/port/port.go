// Package port is what other modules read from subscriptions (ENG-475): the admin console shows a
// member's plan; users and discovery have their own <consumer>_reads.go files. internal/app hands
// these adapters to the consumers' interfaces.
package port

import (
	"context"
	"time"

	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/subscriptions/biz"
)

// AdminSubscription is the "subscription" section of a member's detail page.
type AdminSubscription struct {
	Tier      enum.SubscriptionTier   `json:"tier"`
	ExpiresAt *time.Time              `json:"expiresAt"`
	Status    *enum.EntitlementStatus `json:"status"`
}

// Section is the admin UserDetailSection "subscription".
type Section struct{ load *biz.AdminSection }

// NewSection returns the detail section.
func NewSection(l *biz.AdminSection) *Section { return &Section{load: l} }

var (
	_ adminport.UserDetailSection = (*Section)(nil)
	_ UsersReads                  = (*biz.UsersReads)(nil)
)

// Name implements admin port.UserDetailSection.
func (s *Section) Name() string { return "subscription" }

// Shape implements admin port.UserDetailSection.
func (s *Section) Shape() any { return AdminSubscription{} }

// Load implements admin port.UserDetailSection: the current entitlement with the latest end.
func (s *Section) Load(ctx context.Context, userID string, _ bool) (any, error) {
	a, err := s.load.Run(ctx, userID)
	if err != nil {
		return nil, err
	}
	return AdminSubscription{Tier: a.Tier, ExpiresAt: a.ExpiresAt, Status: a.Status}, nil
}
