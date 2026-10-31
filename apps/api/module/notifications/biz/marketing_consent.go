package biz

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"strings"
	"time"

	"api/common/ids"
	"api/component/crypto"
	"api/internal/enum"
	"api/module/notifications/model"
)

type consentStore interface {
	GetConsent(ctx context.Context, userID string) (model.Consent, bool, error)
	// SaveConsent upserts the current state and appends the event, in one transaction.
	SaveConsent(ctx context.Context, c model.Consent, e model.ConsentEvent) error
	UserExists(ctx context.Context, userID string) (bool, error)
	IsSuppressed(ctx context.Context, emailHash string) (bool, error)
	AddSuppression(ctx context.Context, s model.Suppression) error
	// MarkOpened sets opened_at on the delivery with this provider message id.
	MarkOpened(ctx context.Context, messageID string, at time.Time) error
	// DeliveryUserID is the member of the delivery with this provider message id.
	DeliveryUserID(ctx context.Context, messageID string) (string, bool, error)
	UserEmail(ctx context.Context, userID string) (string, bool, error)
	UserIDByEmail(ctx context.Context, email string) (string, bool, error)
	// DeleteUserMarketing is MKT-6: the purge drops consent and deliveries; suppression hashes stay.
	DeleteUserMarketing(ctx context.Context, userID string) error
}

// ConsentState is the consent a member sees.
type ConsentState struct {
	OptIn     bool
	ChangedAt *time.Time
	Source    *enum.MarketingConsentSource
}

// EmailHash is the key of a suppression row (MKT-18): never the address itself.
func EmailHash(email string) string {
	return crypto.SHA256Hex([]byte(strings.ToLower(strings.TrimSpace(email))))
}

// SignUnsubscribe is MKT-16: `base64url(userId).base64url(HMAC-SHA256(userId))`. No expiry, so a
// link in an old email keeps working.
func (s *Service) SignUnsubscribe(userID string) string {
	return base64.RawURLEncoding.EncodeToString([]byte(userID)) + "." + s.mac(userID)
}

func (s *Service) mac(userID string) string {
	m := hmac.New(sha256.New, []byte(s.cfg.UnsubscribeSecret))
	m.Write([]byte(userID))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

// verifyUnsubscribe returns the member id, or false for anything not signed by us.
func (s *Service) verifyUnsubscribe(token string) (string, bool) {
	if token == "" || len(token) > 200 {
		return "", false
	}
	idPart, macPart, ok := strings.Cut(token, ".")
	if !ok || idPart == "" || macPart == "" {
		return "", false
	}
	raw, err := base64.RawURLEncoding.DecodeString(idPart)
	if err != nil {
		return "", false
	}
	userID := string(raw)
	if !hmac.Equal([]byte(s.mac(userID)), []byte(macPart)) {
		return "", false
	}
	return userID, true
}

// Consent is the member's current marketing email consent (MKT-1).
func (s *Service) Consent(ctx context.Context, userID string) (ConsentState, error) {
	c, ok, err := s.store.GetConsent(ctx, userID)
	if err != nil || !ok {
		return ConsentState{}, err
	}
	at, src := c.ChangedAt, c.Source
	return ConsentState{OptIn: c.OptIn, ChangedAt: &at, Source: &src}, nil
}

// SetConsent is MKT-3: a no-op when the state already matches, so repeated unsubscribes add no history.
func (s *Service) SetConsent(ctx context.Context, userID string, optIn bool, source enum.MarketingConsentSource, meta Meta) (ConsentState, error) {
	cur, ok, err := s.store.GetConsent(ctx, userID)
	if err != nil {
		return ConsentState{}, err
	}
	if (ok && cur.OptIn == optIn) || (!ok && !optIn) {
		return s.Consent(ctx, userID)
	}
	now := s.clock.Now()
	ev := model.ConsentEvent{ID: ids.New(), UserID: userID, OptIn: optIn, Source: source, CreatedAt: now}
	if meta.IP != "" {
		ev.IP = &meta.IP
	}
	if meta.UserAgent != "" {
		ev.UserAgent = &meta.UserAgent
	}
	if err := s.store.SaveConsent(ctx, model.Consent{UserID: userID, OptIn: optIn, Source: source, ChangedAt: now, CreatedAt: now}, ev); err != nil {
		return ConsentState{}, err
	}
	return s.Consent(ctx, userID)
}

// Unsubscribe is MKT-14..16: the signed token is the authority, no session. A test-send token (no
// member) is accepted and changes nothing.
func (s *Service) Unsubscribe(ctx context.Context, token string, source enum.MarketingConsentSource, meta Meta) error {
	userID, ok := s.verifyUnsubscribe(token)
	if !ok {
		return model.ErrInvalidUnsubscribeToken
	}
	if !ids.Valid(userID) {
		return nil
	}
	exists, err := s.store.UserExists(ctx, userID)
	if err != nil || !exists {
		return err
	}
	_, err = s.SetConsent(ctx, userID, false, source, meta)
	return err
}

// IsSuppressed reports a bounced or complained address.
func (s *Service) IsSuppressed(ctx context.Context, email string) (bool, error) {
	return s.store.IsSuppressed(ctx, EmailHash(email))
}

// HandleProviderEvent is MKT-18: a bounce or complaint suppresses the address and opts its member
// out; an open marks the delivery.
func (s *Service) HandleProviderEvent(ctx context.Context, ev model.ProviderEvent) error {
	if ev.Type == "open" {
		if ev.MessageID == "" {
			return nil
		}
		return s.store.MarkOpened(ctx, ev.MessageID, s.clock.Now())
	}
	email := strings.ToLower(strings.TrimSpace(ev.Email))
	if email == "" && ev.MessageID != "" {
		if uid, ok, err := s.store.DeliveryUserID(ctx, ev.MessageID); err != nil {
			return err
		} else if ok {
			if e, found, err := s.store.UserEmail(ctx, uid); err != nil {
				return err
			} else if found {
				email = strings.ToLower(e)
			}
		}
	}
	if email == "" {
		return nil
	}
	reason := enum.MarketingConsentSourceComplaint
	if ev.Type == "bounce" {
		reason = enum.MarketingConsentSourceBounce
	}
	if err := s.store.AddSuppression(ctx, model.Suppression{EmailHash: EmailHash(email), Reason: reason, CreatedAt: s.clock.Now()}); err != nil {
		return err
	}
	if uid, ok, err := s.store.UserIDByEmail(ctx, email); err != nil {
		return err
	} else if ok {
		_, err := s.SetConsent(ctx, uid, false, reason, Meta{})
		return err
	}
	return nil
}

// WebhookAuthorized checks the shared secret of POST /email/events.
func (s *Service) WebhookAuthorized(secret string) bool {
	return s.cfg.WebhookSecret != "" && secret != "" && hmac.Equal([]byte(secret), []byte(s.cfg.WebhookSecret))
}
