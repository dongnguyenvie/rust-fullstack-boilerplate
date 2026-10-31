package biz

import (
	"context"

	"api/internal/enum"
	"api/module/appconfig/model"
)

// LegalDocumentStore is what the legal document read needs from storage.
type LegalDocumentStore interface {
	// LatestLegal returns the most recently published document of a type and locale.
	LatestLegal(ctx context.Context, t enum.LegalDocumentType, l enum.Locale) (model.LegalDocument, bool, error)
}

// LegalDocument returns the current document in a locale (APP-7).
type LegalDocument struct{ store LegalDocumentStore }

// NewLegalDocument returns the use case.
func NewLegalDocument(store LegalDocumentStore) *LegalDocument { return &LegalDocument{store: store} }

// Run returns the current document in locale, falling back to English; nil when none is published.
func (u *LegalDocument) Run(ctx context.Context, t enum.LegalDocumentType, l enum.Locale) (*model.LegalDocument, error) {
	d, ok, err := u.store.LatestLegal(ctx, t, l)
	if err != nil {
		return nil, err
	}
	if !ok && l != model.DefaultLegalLocale {
		d, ok, err = u.store.LatestLegal(ctx, t, model.DefaultLegalLocale)
		if err != nil {
			return nil, err
		}
	}
	if !ok {
		return nil, nil
	}
	return &d, nil
}
