package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/subscriptions/model"
)

// AdminSectionStore is what the admin member section needs from storage.
type AdminSectionStore interface {
	// CurrentEntitlement is the current entitlement of plan with the latest end (any plan when empty).
	CurrentEntitlement(ctx context.Context, userID string, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error)
}

// AdminSubscription is a member's plan as the admin member page shows it.
type AdminSubscription struct {
	Tier      enum.SubscriptionTier
	ExpiresAt *time.Time
	Status    *enum.EntitlementStatus
}

// AdminSection loads the "subscription" section of the admin member page.
type AdminSection struct {
	store AdminSectionStore
	d     Deps
}

// NewAdminSection returns the use case.
func NewAdminSection(store AdminSectionStore, d Deps) *AdminSection {
	return &AdminSection{store: store, d: d}
}

// Run is the current entitlement with the latest end, or the free plan.
func (s *AdminSection) Run(ctx context.Context, userID string) (AdminSubscription, error) {
	e, err := s.store.CurrentEntitlement(ctx, userID, "", s.d.Clock.Now())
	if err != nil {
		return AdminSubscription{}, err
	}
	if e == nil {
		return AdminSubscription{Tier: enum.SubscriptionTierFree}, nil
	}
	status := enum.EntitlementStatus(e.Status)
	return AdminSubscription{Tier: enum.SubscriptionTier(e.Plan), ExpiresAt: ptr(e.ExpiresAt), Status: &status}, nil
}
