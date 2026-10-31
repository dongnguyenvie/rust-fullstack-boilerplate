package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/appconfig/model"
)

// LegalVersionsStore is what the legal versions read needs from storage.
type LegalVersionsStore interface {
	// LatestLegal returns the most recently published document of a type and locale.
	LatestLegal(ctx context.Context, t enum.LegalDocumentType, l enum.Locale) (model.LegalDocument, bool, error)
}

// Version is the current version of one document type.
type Version struct {
	Type        enum.LegalDocumentType
	Version     *string
	PublishedAt *time.Time
}

// LegalVersions is the current version of each type; the English document decides, both languages
// being published together (APP-8).
type LegalVersions struct {
	store LegalVersionsStore
	d     Deps
}

// NewLegalVersions returns the use case.
func NewLegalVersions(store LegalVersionsStore, d Deps) *LegalVersions {
	return &LegalVersions{store: store, d: d}
}

// Run returns the current version of each document type.
func (u *LegalVersions) Run(ctx context.Context) ([]Version, error) {
	if v, ok, err := u.d.Versions.Get(ctx, versionsKey); err == nil && ok {
		return v, nil
	}
	out := make([]Version, 0, len(enum.LegalDocumentTypeValues))
	for _, t := range enum.LegalDocumentTypeValues {
		d, ok, err := u.store.LatestLegal(ctx, t, model.DefaultLegalLocale)
		if err != nil {
			return nil, err
		}
		v := Version{Type: t}
		if ok {
			ver, at := d.Version, d.PublishedAt
			v.Version, v.PublishedAt = &ver, &at
		}
		out = append(out, v)
	}
	_ = u.d.Versions.Set(ctx, versionsKey, out, versionsTTL)
	return out, nil
}
