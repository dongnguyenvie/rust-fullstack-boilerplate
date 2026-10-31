package biz

import (
	"context"

	"api/internal/enum"
	"api/module/appconfig/model"
)

// Consents are the Terms and Privacy versions a member must have accepted (ACC-25..27).
type Consents struct {
	Terms   string
	Privacy string
}

// ConsentVersions answers the versions a member must accept; before the first publish both are "1".
type ConsentVersions struct{ versions *LegalVersions }

// NewConsentVersions returns the use case.
func NewConsentVersions(store LegalVersionsStore, d Deps) *ConsentVersions {
	return &ConsentVersions{versions: NewLegalVersions(store, d)}
}

// Run returns the consent versions.
func (u *ConsentVersions) Run(ctx context.Context) (Consents, error) {
	vs, err := u.versions.Run(ctx)
	if err != nil {
		return Consents{}, err
	}
	find := func(t enum.LegalDocumentType) string {
		for _, v := range vs {
			if v.Type == t && v.Version != nil {
				return *v.Version
			}
		}
		return model.UnpublishedLegalVersion
	}
	return Consents{Terms: find(enum.LegalDocumentTypeTerms), Privacy: find(enum.LegalDocumentTypePrivacy)}, nil
}
