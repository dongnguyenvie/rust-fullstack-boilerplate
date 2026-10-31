package biz

import (
	"context"

	"api/common/ids"
	"api/internal/enum"
	"api/module/notifications/model"
)

// SetConsentStore is what changing the consent needs from storage.
type SetConsentStore interface {
	GetConsentStore
	// SaveConsent upserts the current state and appends the event, in one transaction.
	SaveConsent(ctx context.Context, c model.Consent, e model.ConsentEvent) error
}

// SetConsent is MKT-3: a no-op when the state already matches, so repeated unsubscribes add no
// history. Unsubscribe and the provider events share it.
type SetConsent struct {
	store SetConsentStore
	d     Deps
	get   *GetConsent
}

// NewSetConsent returns the use case.
func NewSetConsent(store SetConsentStore, d Deps) *SetConsent {
	return &SetConsent{store: store, d: d, get: NewGetConsent(store, d)}
}

// Run sets the consent and returns the state after.
func (u *SetConsent) Run(ctx context.Context, userID string, optIn bool, source enum.MarketingConsentSource, meta Meta) (ConsentState, error) {
	cur, ok, err := u.store.GetConsent(ctx, userID)
	if err != nil {
		return ConsentState{}, err
	}
	if (ok && cur.OptIn == optIn) || (!ok && !optIn) {
		return u.get.Run(ctx, userID)
	}
	now := u.d.Clock.Now()
	ev := model.ConsentEvent{ID: ids.New(), UserID: userID, OptIn: optIn, Source: source, CreatedAt: now}
	if meta.IP != "" {
		ev.IP = &meta.IP
	}
	if meta.UserAgent != "" {
		ev.UserAgent = &meta.UserAgent
	}
	if err := u.store.SaveConsent(ctx, model.Consent{UserID: userID, OptIn: optIn, Source: source, ChangedAt: now, CreatedAt: now}, ev); err != nil {
		return ConsentState{}, err
	}
	return u.get.Run(ctx, userID)
}
