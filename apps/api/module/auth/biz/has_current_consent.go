package biz

import "context"

// HasCurrentConsentStore is what the consent check needs from storage.
type HasCurrentConsentStore interface {
	HasConsent(ctx context.Context, userID, document, version string) (bool, error)
}

// HasCurrentConsent answers whether the member accepted both current versions (ACC-27); it is the
// consent guard's checker.
type HasCurrentConsent struct{ consents consents }

// NewHasCurrentConsent returns the use case.
func NewHasCurrentConsent(store HasCurrentConsentStore, d Deps) *HasCurrentConsent {
	return &HasCurrentConsent{consents: consents{d: d, store: store}}
}

// HasCurrentConsent implements port.ConsentChecker.
func (u *HasCurrentConsent) HasCurrentConsent(ctx context.Context, userID string) (bool, error) {
	return u.consents.has(ctx, userID)
}
