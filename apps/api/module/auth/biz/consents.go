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

// consentReader reads accepted versions.
type consentReader interface {
	HasConsent(ctx context.Context, userID, document, version string) (bool, error)
}

// consents is the consent check the use cases share: the current versions, the refusal of an
// outdated acceptance (ACC-25) and the member's standing (ACC-27).
type consents struct {
	d     Deps
	store consentReader
}

func (c consents) current(ctx context.Context) (ConsentVersions, error) {
	terms, privacy, err := c.d.Legal.ConsentVersions(ctx)
	return ConsentVersions{TermsVersion: terms, PrivacyVersion: privacy}, err
}

// assertCurrent refuses a would-be member who did not send the current versions (ACC-25).
func (c consents) assertCurrent(ctx context.Context, v *ConsentVersions) error {
	if v == nil {
		return model.ErrConsentRequired
	}
	cur, err := c.current(ctx)
	if err != nil {
		return err
	}
	if v.TermsVersion != cur.TermsVersion || v.PrivacyVersion != cur.PrivacyVersion {
		return model.ErrConsentOutdated
	}
	return nil
}

// has is true when the member accepted both current versions (ACC-27); a yes is cached.
func (c consents) has(ctx context.Context, userID string) (bool, error) {
	cur, err := c.current(ctx)
	if err != nil {
		return false, err
	}
	key := "auth-consent:" + userID + ":" + cur.TermsVersion + ":" + cur.PrivacyVersion
	if _, ok, err := c.d.Cache.Get(ctx, key); err == nil && ok {
		return true, nil
	}
	terms, err := c.store.HasConsent(ctx, userID, string(enum.ConsentDocumentTerms), cur.TermsVersion)
	if err != nil {
		return false, err
	}
	privacy, err := c.store.HasConsent(ctx, userID, string(enum.ConsentDocumentPrivacy), cur.PrivacyVersion)
	if err != nil {
		return false, err
	}
	ok := terms && privacy
	if ok {
		if err := c.d.Cache.Set(ctx, key, []byte("1"), model.ConsentCacheTTL); err != nil {
			c.d.Log.WarnContext(ctx, "auth: consent not cached", "err", err)
		}
	}
	return ok, nil
}
