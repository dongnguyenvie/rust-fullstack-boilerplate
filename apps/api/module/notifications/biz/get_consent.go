package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/notifications/model"
)

// GetConsentStore is what reading the consent needs from storage.
type GetConsentStore interface {
	GetConsent(ctx context.Context, userID string) (model.Consent, bool, error)
}

// ConsentState is the consent a member sees.
type ConsentState struct {
	OptIn     bool
	ChangedAt *time.Time
	Source    *enum.MarketingConsentSource
}

// GetConsent is the member's current marketing email consent (MKT-1).
type GetConsent struct{ store GetConsentStore }

// NewGetConsent returns the use case.
func NewGetConsent(store GetConsentStore, _ Deps) *GetConsent { return &GetConsent{store: store} }

// Run returns the consent; opted out with no time until the member chose.
func (u *GetConsent) Run(ctx context.Context, userID string) (ConsentState, error) {
	c, ok, err := u.store.GetConsent(ctx, userID)
	if err != nil || !ok {
		return ConsentState{}, err
	}
	at, src := c.ChangedAt, c.Source
	return ConsentState{OptIn: c.OptIn, ChangedAt: &at, Source: &src}, nil
}
