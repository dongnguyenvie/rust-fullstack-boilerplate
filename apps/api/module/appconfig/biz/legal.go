package biz

import (
	"context"
	"regexp"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/appconfig/model"
)

type legalStore interface {
	// LatestLegal returns the most recently published document of a type and locale.
	LatestLegal(ctx context.Context, t enum.LegalDocumentType, l enum.Locale) (model.LegalDocument, bool, error)
	// CreateLegal inserts a document; a duplicate (type, locale, version) is model.ErrVersionExists.
	CreateLegal(ctx context.Context, d model.LegalDocument) error
}

var legalVersion = regexp.MustCompile(`^[A-Za-z0-9._-]{1,32}$`)

// Version is the current version of one document type.
type Version struct {
	Type        enum.LegalDocumentType `json:"type"`
	Version     *string                `json:"version"`
	PublishedAt *time.Time             `json:"publishedAt"`
}

// ConsentVersions are the Terms and Privacy versions a member must have accepted (ACC-25..27).
type ConsentVersions struct {
	Terms   string
	Privacy string
}

// LegalDocument returns the current document in locale, falling back to English (APP-7); nil when
// none is published.
func (s *Service) LegalDocument(ctx context.Context, t enum.LegalDocumentType, l enum.Locale) (*model.LegalDocument, error) {
	d, ok, err := s.store.LatestLegal(ctx, t, l)
	if err != nil {
		return nil, err
	}
	if !ok && l != model.DefaultLegalLocale {
		d, ok, err = s.store.LatestLegal(ctx, t, model.DefaultLegalLocale)
		if err != nil {
			return nil, err
		}
	}
	if !ok {
		return nil, nil
	}
	return &d, nil
}

// LegalVersions is the current version of each type; the English document decides, both languages
// being published together (APP-8).
func (s *Service) LegalVersions(ctx context.Context) ([]Version, error) {
	if v, ok, err := s.versions.Get(ctx, versionsKey); err == nil && ok {
		return v, nil
	}
	out := make([]Version, 0, len(enum.LegalDocumentTypeValues))
	for _, t := range enum.LegalDocumentTypeValues {
		d, ok, err := s.store.LatestLegal(ctx, t, model.DefaultLegalLocale)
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
	_ = s.versions.Set(ctx, versionsKey, out, versionsTTL)
	return out, nil
}

// ConsentVersions are the versions a member must accept; before the first publish both are "1".
func (s *Service) ConsentVersions(ctx context.Context) (ConsentVersions, error) {
	vs, err := s.LegalVersions(ctx)
	if err != nil {
		return ConsentVersions{}, err
	}
	find := func(t enum.LegalDocumentType) string {
		for _, v := range vs {
			if v.Type == t && v.Version != nil {
				return *v.Version
			}
		}
		return model.UnpublishedLegalVersion
	}
	return ConsentVersions{Terms: find(enum.LegalDocumentTypeTerms), Privacy: find(enum.LegalDocumentTypePrivacy)}, nil
}

// PublishInput is a new document version.
type PublishInput struct {
	Type    enum.LegalDocumentType
	Locale  enum.Locale
	Version string
	Content string
}

// Publish inserts a new version (APP-11): the latest published_at is current, and a new Terms or
// Privacy version makes every member accept again.
func (s *Service) Publish(ctx context.Context, actorID string, in PublishInput, meta Meta) (model.LegalDocument, error) {
	if !legalVersion.MatchString(in.Version) {
		return model.LegalDocument{}, model.ErrInvalidVersion
	}
	d := model.LegalDocument{
		ID: ids.New(), Type: in.Type, Locale: in.Locale, Version: in.Version, Content: in.Content,
		PublishedByID: &actorID, PublishedAt: s.clock.Now(),
	}
	if err := s.store.CreateLegal(ctx, d); err != nil {
		return model.LegalDocument{}, err
	}
	_ = s.versions.Delete(ctx, versionsKey)
	s.record(ctx, actorID, model.AuditActionLegalPublish, model.AuditEntityLegalDocument, d.ID, nil,
		map[string]string{"type": string(in.Type), "locale": string(in.Locale), "version": in.Version}, meta)
	return d, nil
}
