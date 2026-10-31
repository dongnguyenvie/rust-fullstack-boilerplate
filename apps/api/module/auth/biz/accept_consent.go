package biz

import (
	"context"

	"api/module/auth/port"
)

// ConsentStore reads and appends consent rows.
type ConsentStore interface {
	HasCurrentConsentStore
	RecordConsent(ctx context.Context, r ConsentRecord) error
}

// AcceptConsent records the current versions (acceptConsent); only the current ones are accepted.
type AcceptConsent struct {
	store    ConsentStore
	consents consents
}

// NewAcceptConsent returns the use case.
func NewAcceptConsent(store ConsentStore, d Deps) *AcceptConsent {
	return &AcceptConsent{store: store, consents: consents{d: d, store: store}}
}

// Run records the acceptance.
func (u *AcceptConsent) Run(ctx context.Context, userID string, c ConsentVersions, meta port.ClientMeta) error {
	if err := u.consents.assertCurrent(ctx, &c); err != nil {
		return err
	}
	return u.store.RecordConsent(ctx, ConsentRecord{UserID: userID, Versions: c, Meta: meta})
}
