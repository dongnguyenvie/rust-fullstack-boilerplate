package biz

import (
	"context"
	"crypto/hmac"
	"strings"
	"time"

	"api/component/crypto"
	"api/internal/enum"
	"api/module/notifications/model"
)

// ProviderEventStore is what a provider event needs from storage.
type ProviderEventStore interface {
	SetConsentStore
	AddSuppression(ctx context.Context, s model.Suppression) error
	// MarkOpened sets opened_at on the delivery with this provider message id.
	MarkOpened(ctx context.Context, messageID string, at time.Time) error
	// DeliveryUserID is the member of the delivery with this provider message id.
	DeliveryUserID(ctx context.Context, messageID string) (string, bool, error)
}

// EmailHash is the key of a suppression row (MKT-18): never the address itself.
func EmailHash(email string) string {
	return crypto.SHA256Hex([]byte(strings.ToLower(strings.TrimSpace(email))))
}

// ProviderEvent is MKT-18: a bounce or complaint suppresses the address and opts its member out;
// an open marks the delivery.
type ProviderEvent struct {
	store   ProviderEventStore
	d       Deps
	members MailMembers
	set     *SetConsent
}

// NewProviderEvent returns the use case.
func NewProviderEvent(store ProviderEventStore, d Deps) *ProviderEvent {
	return &ProviderEvent{store: store, d: d, members: d.MailMembers, set: NewSetConsent(store, d)}
}

// Authorized checks the shared secret of POST /email/events.
func (u *ProviderEvent) Authorized(secret string) bool {
	want := u.d.Config.WebhookSecret
	return want != "" && secret != "" && hmac.Equal([]byte(secret), []byte(want))
}

// Run handles one normalised provider event.
func (u *ProviderEvent) Run(ctx context.Context, ev model.ProviderEvent) error {
	if ev.Type == "open" {
		if ev.MessageID == "" {
			return nil
		}
		return u.store.MarkOpened(ctx, ev.MessageID, u.d.Clock.Now())
	}
	email := strings.ToLower(strings.TrimSpace(ev.Email))
	if email == "" && ev.MessageID != "" {
		uid, ok, err := u.store.DeliveryUserID(ctx, ev.MessageID)
		if err != nil {
			return err
		}
		if ok {
			found, err := u.members.MailMembers(ctx, []string{uid})
			if err != nil {
				return err
			}
			if m, exists := found[uid]; exists {
				email = strings.ToLower(m.Email)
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
	if err := u.store.AddSuppression(ctx, model.Suppression{EmailHash: EmailHash(email), Reason: reason, CreatedAt: u.d.Clock.Now()}); err != nil {
		return err
	}
	uid, ok, err := u.members.MailMemberIDByEmail(ctx, email)
	if err != nil || !ok {
		return err
	}
	_, err = u.set.Run(ctx, uid, false, reason, Meta{})
	return err
}
