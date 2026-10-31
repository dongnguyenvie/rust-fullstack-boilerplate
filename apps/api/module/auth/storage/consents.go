package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/model"
)

func consentRows(c biz.ConsentRecord) []model.Consent {
	now := time.Now().UTC()
	row := func(doc enum.ConsentDocument, version string) model.Consent {
		return model.Consent{
			ID: ids.New(), UserID: c.UserID, Document: string(doc), Version: version, AcceptedAt: now, CreatedAt: now,
			IP: optional(c.Meta.IP), UserAgent: optional(c.Meta.UserAgent), Platform: optional(c.Platform), AppVersion: optional(c.AppVersion),
		}
	}
	return []model.Consent{
		row(enum.ConsentDocumentTerms, c.Versions.TermsVersion),
		row(enum.ConsentDocumentPrivacy, c.Versions.PrivacyVersion),
	}
}

// HasConsent implements biz.HasCurrentConsentStore.
func (s *Store) HasConsent(ctx context.Context, userID, document, version string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Consent{}).
		Where("user_id = ? AND document = ? AND version = ?", userID, document, version).Limit(1).Count(&n).Error
	return n > 0, err
}

// RecordConsent implements biz.ConsentStore.
func (s *Store) RecordConsent(ctx context.Context, c biz.ConsentRecord) error {
	return dbtx.Conn(ctx, s.db).Create(consentRows(c)).Error
}

// CreateConsents implements biz.SignInStore.
func (s *Store) CreateConsents(ctx context.Context, c biz.ConsentRecord) error {
	return s.RecordConsent(ctx, c)
}
