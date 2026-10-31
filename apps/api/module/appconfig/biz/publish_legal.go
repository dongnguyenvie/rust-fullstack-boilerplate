package biz

import (
	"context"
	"regexp"

	"api/common/ids"
	"api/internal/enum"
	"api/module/appconfig/model"
)

// PublishLegalStore is what publishing a document needs from storage.
type PublishLegalStore interface {
	// CreateLegal inserts a document; a duplicate (type, locale, version) is model.ErrVersionExists.
	CreateLegal(ctx context.Context, d model.LegalDocument) error
}

var legalVersion = regexp.MustCompile(`^[A-Za-z0-9._-]{1,32}$`)

// PublishInput is a new document version.
type PublishInput struct {
	Type    enum.LegalDocumentType
	Locale  enum.Locale
	Version string
	Content string
}

// PublishLegal inserts a new version (APP-11).
type PublishLegal struct {
	store PublishLegalStore
	d     Deps
}

// NewPublishLegal returns the use case.
func NewPublishLegal(store PublishLegalStore, d Deps) *PublishLegal {
	return &PublishLegal{store: store, d: d}
}

// Run inserts the version: the latest published_at is current, and a new Terms or Privacy version
// makes every member accept again.
func (u *PublishLegal) Run(ctx context.Context, actorID string, in PublishInput, meta Meta) (model.LegalDocument, error) {
	if !legalVersion.MatchString(in.Version) {
		return model.LegalDocument{}, model.ErrInvalidVersion
	}
	d := model.LegalDocument{
		ID: ids.New(), Type: in.Type, Locale: in.Locale, Version: in.Version, Content: in.Content,
		PublishedByID: &actorID, PublishedAt: u.d.Clock.Now(),
	}
	if err := u.store.CreateLegal(ctx, d); err != nil {
		return model.LegalDocument{}, err
	}
	_ = u.d.Versions.Delete(ctx, versionsKey)
	record(ctx, u.d, actorID, model.AuditActionLegalPublish, model.AuditEntityLegalDocument, d.ID, nil,
		map[string]string{"type": string(in.Type), "locale": string(in.Locale), "version": in.Version}, meta)
	return d, nil
}
