package biz

import (
	"context"

	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// ConsentVersions are the Terms and Privacy versions a member accepts.
type ConsentVersions struct {
	TermsVersion   string
	PrivacyVersion string
}

// LegalVersions gives the current published versions (app-config legal documents, APP-8).
type LegalVersions interface {
	ConsentVersions(ctx context.Context) (terms, privacy string, err error)
}

// ConsentRecord is who accepted, from where.
type ConsentRecord struct {
	UserID     string
	Versions   ConsentVersions
	Meta       port.ClientMeta
	Platform   string
	AppVersion string
}

// ConsentStore reads and appends consent rows.
type ConsentStore interface {
	HasConsent(ctx context.Context, userID, document, version string) (bool, error)
	RecordConsent(ctx context.Context, r ConsentRecord) error
}

func (s *Service) currentVersions(ctx context.Context) (ConsentVersions, error) {
	terms, privacy, err := s.Legal.ConsentVersions(ctx)
	return ConsentVersions{TermsVersion: terms, PrivacyVersion: privacy}, err
}

// assertCurrentConsent refuses a would-be new member who did not send the current versions (ACC-25).
func (s *Service) assertCurrentConsent(ctx context.Context, c *ConsentVersions) error {
	if c == nil {
		return model.ErrConsentRequired
	}
	cur, err := s.currentVersions(ctx)
	if err != nil {
		return err
	}
	if c.TermsVersion != cur.TermsVersion || c.PrivacyVersion != cur.PrivacyVersion {
		return model.ErrConsentOutdated
	}
	return nil
}

// HasCurrentConsent is true when the member accepted both current versions (ACC-27); a yes is cached.
func (s *Service) HasCurrentConsent(ctx context.Context, userID string) (bool, error) {
	cur, err := s.currentVersions(ctx)
	if err != nil {
		return false, err
	}
	key := "auth-consent:" + userID + ":" + cur.TermsVersion + ":" + cur.PrivacyVersion
	if _, ok, err := s.Cache.Get(ctx, key); err == nil && ok {
		return true, nil
	}
	terms, err := s.Store.HasConsent(ctx, userID, string(enum.ConsentDocumentTerms), cur.TermsVersion)
	if err != nil {
		return false, err
	}
	privacy, err := s.Store.HasConsent(ctx, userID, string(enum.ConsentDocumentPrivacy), cur.PrivacyVersion)
	if err != nil {
		return false, err
	}
	ok := terms && privacy
	if ok {
		if err := s.Cache.Set(ctx, key, []byte("1"), model.ConsentCacheTTL); err != nil {
			s.Log.WarnContext(ctx, "auth: consent not cached", "err", err)
		}
	}
	return ok, nil
}

// AcceptConsent records the current versions (acceptConsent); only the current ones are accepted.
func (s *Service) AcceptConsent(ctx context.Context, userID string, c ConsentVersions, meta port.ClientMeta) error {
	if err := s.assertCurrentConsent(ctx, &c); err != nil {
		return err
	}
	return s.Store.RecordConsent(ctx, ConsentRecord{UserID: userID, Versions: c, Meta: meta})
}
