package biz

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"api/common/ids"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
	usersport "api/module/users/port"
)

// SendCampaignStore is what a marketing send needs from storage.
type SendCampaignStore interface {
	CampaignFinishStore
	GetConsentStore
	FindCampaign(ctx context.Context, id string) (model.Campaign, bool, error)
	FindDelivery(ctx context.Context, id string) (model.Delivery, bool, error)
	// IsSuppressed reports a suppressed address hash.
	IsSuppressed(ctx context.Context, emailHash string) (bool, error)
	// SentSince reports a SENT delivery to the member since a time, other than excludeID (MKT-10).
	SentSince(ctx context.Context, userID string, since time.Time, excludeID string) (bool, error)
	// SettleDelivery sets the final status of a QUEUED delivery.
	SettleDelivery(ctx context.Context, id, status string) error
	MarkSent(ctx context.Context, id, messageID, locale string, at time.Time) error
}

// SendCampaign is the send of one marketing email (MKT-9, MKT-10, MKT-14). It throws on a transport
// failure so the queue retries; the last attempt marks the delivery FAILED. The dispatch spaces the
// jobs (MKT-12), so a send does not wait for its turn.
type SendCampaign struct {
	store SendCampaignStore
	d     Deps
	key   unsubscribeKey
}

// NewSendCampaign returns the use case.
func NewSendCampaign(store SendCampaignStore, d Deps) *SendCampaign {
	return &SendCampaign{store: store, d: d, key: unsubscribeKey(d.Config.UnsubscribeSecret)}
}

// Handle is the model.JobCampaignSend handler.
func (u *SendCampaign) Handle(ctx context.Context, job queue.Job) error {
	var j model.SendJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return u.Run(ctx, j.DeliveryID, job.Attempt >= model.SendAttempts)
}

// Run sends the email of one delivery.
func (u *SendCampaign) Run(ctx context.Context, deliveryID string, lastAttempt bool) error {
	d, ok, err := u.store.FindDelivery(ctx, deliveryID)
	if err != nil || !ok || d.Status != model.DeliveryQueued {
		return err
	}
	c, ok, err := u.store.FindCampaign(ctx, d.CampaignID)
	if err != nil || !ok {
		return err
	}
	found, err := u.d.MailMembers.MailMembers(ctx, []string{d.UserID})
	if err != nil {
		return err
	}
	to, isMember := found[d.UserID]
	if !isMember || !u.eligible(ctx, to) {
		return u.settle(ctx, d, model.DeliverySkipped)
	}
	if capped, err := u.store.SentSince(ctx, d.UserID, u.d.Clock.Now().AddDate(0, 0, -model.FrequencyCapDays), d.ID); err != nil {
		return err
	} else if capped {
		return u.settle(ctx, d, model.DeliverySkipped)
	}

	locale := model.NormalizeLocale(to.Locale)
	token := u.key.sign(d.UserID)
	first := ""
	if to.FirstName != nil {
		first = *to.FirstName
	}
	cfg := u.d.Config
	messageID := "<" + ids.New() + "@" + mailDomain(cfg.MarketingFrom) + ">"
	err = u.d.Mail.Send(ctx, "marketing-campaign", to.Email, campaignProps(cfg, c, locale, first, token),
		templates.From(cfg.MarketingFrom),
		templates.Header("Message-ID", messageID),
		templates.Header("List-Unsubscribe", "<"+strings.TrimRight(cfg.PublicAPIURL, "/")+"/v1/email/unsubscribe?token="+queryEscape(token)+">"),
		templates.Header("List-Unsubscribe-Post", "List-Unsubscribe=One-Click"))
	if err != nil {
		if !lastAttempt {
			return err
		}
		u.d.Log.WarnContext(ctx, "campaign send failed", "delivery", d.ID, "err", err)
		return u.settle(ctx, d, model.DeliveryFailed)
	}
	if err := u.store.MarkSent(ctx, d.ID, messageID, locale, u.d.Clock.Now()); err != nil {
		return err
	}
	return finishIfDone(ctx, u.store, d.CampaignID, u.d.Clock.Now())
}

// eligible re-checks MKT-9 at send time.
func (u *SendCampaign) eligible(ctx context.Context, m usersport.MailMember) bool {
	if !m.IsActive || m.IsDemo || m.DeletedAt != nil || strings.HasSuffix(m.Email, ".invalid") {
		return false
	}
	switch enum.MemberStatus(m.Status) {
	case enum.MemberStatusOnboarding, enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden:
	default:
		return false
	}
	if c, ok, err := u.store.GetConsent(ctx, m.ID); err != nil || !ok || !c.OptIn {
		return false
	}
	suppressed, err := u.store.IsSuppressed(ctx, EmailHash(m.Email))
	return err == nil && !suppressed
}

func (u *SendCampaign) settle(ctx context.Context, d model.Delivery, status string) error {
	if err := u.store.SettleDelivery(ctx, d.ID, status); err != nil {
		return err
	}
	return finishIfDone(ctx, u.store, d.CampaignID, u.d.Clock.Now())
}

func mailDomain(from string) string {
	if i := strings.LastIndex(from, "@"); i >= 0 {
		return strings.Trim(from[i+1:], "> ")
	}
	return "boilerplate.example.com"
}
