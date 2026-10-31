package biz

import (
	"context"
	"encoding/json"
	"net/url"
	"strings"
	"time"

	"api/common/ids"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
)

type deliveryStore interface {
	// AudienceBatch is MKT-9 + MKT-8: eligible members of a segment with an id above afterID.
	AudienceBatch(ctx context.Context, segment enum.CampaignSegment, afterID string, limit int) ([]model.Recipient, error)
	// CreateDeliveries inserts QUEUED deliveries, skipping (campaign, member) pairs that exist.
	CreateDeliveries(ctx context.Context, ds []model.Delivery) error
	QueuedDeliveryIDs(ctx context.Context, campaignID string, userIDs []string) ([]string, error)
	FindDelivery(ctx context.Context, id string) (model.Delivery, bool, error)
	MailUser(ctx context.Context, userID string) (model.MailUser, bool, error)
	// SentSince reports a SENT delivery to the member since a time, other than excludeID (MKT-10).
	SentSince(ctx context.Context, userID string, since time.Time, excludeID string) (bool, error)
	// SettleDelivery sets the final status of a QUEUED delivery.
	SettleDelivery(ctx context.Context, id, status string) error
	MarkSent(ctx context.Context, id, messageID, locale string, at time.Time) error
	CountDeliveries(ctx context.Context, campaignID string) (int, error)
	CountQueued(ctx context.Context, campaignID string) (int, error)
	// StartDispatch moves a SCHEDULED or SENDING campaign to SENDING and reports whether it did.
	StartDispatch(ctx context.Context, campaignID string, at time.Time) (bool, error)
}

type dispatchJob struct {
	CampaignID string `json:"campaignId"`
}

type sendJob struct {
	DeliveryID string `json:"deliveryId"`
}

// SendAttempts is the retry budget of a marketing send job; the last attempt marks the delivery FAILED.
const SendAttempts = 5

func queryEscape(s string) string { return url.QueryEscape(s) }

// HandleDispatch is the delayed dispatch of a campaign (MKT-12): one delivery per eligible member
// (idempotent on retry), then one send job each.
func (s *Service) HandleDispatch(ctx context.Context, job queue.Job) error {
	var j dispatchJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	now := s.clock.Now()
	started, err := s.store.StartDispatch(ctx, j.CampaignID, now)
	if err != nil || !started {
		return err
	}
	c, ok, err := s.store.FindCampaign(ctx, j.CampaignID)
	if err != nil || !ok {
		return err
	}
	after := ""
	for {
		batch, err := s.store.AudienceBatch(ctx, c.Segment, after, model.DispatchBatch)
		if err != nil {
			return err
		}
		if len(batch) == 0 {
			break
		}
		after = batch[len(batch)-1].ID
		ds := make([]model.Delivery, len(batch))
		uids := make([]string, len(batch))
		for i, r := range batch {
			ds[i] = model.Delivery{ID: ids.New(), CampaignID: c.ID, UserID: r.ID, Locale: model.NormalizeLocale(r.Locale), Status: model.DeliveryQueued, CreatedAt: now}
			uids[i] = r.ID
		}
		if err := s.store.CreateDeliveries(ctx, ds); err != nil {
			return err
		}
		queued, err := s.store.QueuedDeliveryIDs(ctx, c.ID, uids)
		if err != nil {
			return err
		}
		for _, id := range queued {
			payload, _ := json.Marshal(sendJob{DeliveryID: id})
			if _, err := s.jobs.Enqueue(ctx, JobCampaignSend, payload, queue.WithID("send-"+id)); err != nil {
				return err
			}
		}
		if len(batch) < model.DispatchBatch {
			break
		}
	}
	n, err := s.store.CountDeliveries(ctx, c.ID)
	if err != nil {
		return err
	}
	if err := s.store.UpdateCampaign(ctx, c.ID, map[string]any{"recipient_count": n}); err != nil {
		return err
	}
	s.log.InfoContext(ctx, "campaign dispatched", "campaign", c.ID, "recipients", n)
	return s.finishIfDone(ctx, c.ID)
}

// HandleSend is the send of one marketing email (MKT-9, MKT-10, MKT-14). It throws on a transport
// failure so the queue retries; the last attempt marks the delivery FAILED.
func (s *Service) HandleSend(ctx context.Context, job queue.Job) error {
	var j sendJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return s.Send(ctx, j.DeliveryID, job.Attempt >= SendAttempts)
}

// Send sends the email of one delivery.
func (s *Service) Send(ctx context.Context, deliveryID string, lastAttempt bool) error {
	d, ok, err := s.store.FindDelivery(ctx, deliveryID)
	if err != nil || !ok || d.Status != model.DeliveryQueued {
		return err
	}
	c, ok, err := s.store.FindCampaign(ctx, d.CampaignID)
	if err != nil || !ok {
		return err
	}
	u, found, err := s.store.MailUser(ctx, d.UserID)
	if err != nil {
		return err
	}
	if !found || !s.eligible(ctx, u) {
		return s.settle(ctx, d, model.DeliverySkipped)
	}
	if capped, err := s.store.SentSince(ctx, d.UserID, s.clock.Now().AddDate(0, 0, -model.FrequencyCapDays), d.ID); err != nil {
		return err
	} else if capped {
		return s.settle(ctx, d, model.DeliverySkipped)
	}

	if err := s.waitTurn(ctx); err != nil {
		return err
	}
	locale := model.NormalizeLocale(u.Locale)
	token := s.SignUnsubscribe(d.UserID)
	first := ""
	if u.FirstName != nil {
		first = *u.FirstName
	}
	messageID := "<" + ids.New() + "@" + mailDomain(s.cfg.MarketingFrom) + ">"
	err = s.mail.Send(ctx, "marketing-campaign", u.Email, s.campaignProps(c, locale, first, token),
		templates.From(s.cfg.MarketingFrom),
		templates.Header("Message-ID", messageID),
		templates.Header("List-Unsubscribe", "<"+strings.TrimRight(s.cfg.PublicAPIURL, "/")+"/v1/email/unsubscribe?token="+queryEscape(token)+">"),
		templates.Header("List-Unsubscribe-Post", "List-Unsubscribe=One-Click"))
	if err != nil {
		if !lastAttempt {
			return err
		}
		s.log.WarnContext(ctx, "campaign send failed", "delivery", d.ID, "err", err)
		return s.settle(ctx, d, model.DeliveryFailed)
	}
	if err := s.store.MarkSent(ctx, d.ID, messageID, locale, s.clock.Now()); err != nil {
		return err
	}
	return s.finishIfDone(ctx, d.CampaignID)
}

// eligible re-checks MKT-9 at send time.
func (s *Service) eligible(ctx context.Context, u model.MailUser) bool {
	if !u.IsActive || u.IsDemo || u.DeletedAt != nil || strings.HasSuffix(u.Email, ".invalid") {
		return false
	}
	switch enum.MemberStatus(u.Status) {
	case enum.MemberStatusOnboarding, enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden:
	default:
		return false
	}
	if c, err := s.Consent(ctx, u.ID); err != nil || !c.OptIn {
		return false
	}
	suppressed, err := s.IsSuppressed(ctx, u.Email)
	return err == nil && !suppressed
}

func (s *Service) settle(ctx context.Context, d model.Delivery, status string) error {
	if err := s.store.SettleDelivery(ctx, d.ID, status); err != nil {
		return err
	}
	return s.finishIfDone(ctx, d.CampaignID)
}

// finishIfDone marks the campaign SENT once nothing is queued.
func (s *Service) finishIfDone(ctx context.Context, campaignID string) error {
	n, err := s.store.CountQueued(ctx, campaignID)
	if err != nil || n > 0 {
		return err
	}
	_, err = s.store.UpdateCampaignIf(ctx, campaignID, enum.CampaignStatusSending, map[string]any{
		"status": enum.CampaignStatusSent, "finished_at": s.clock.Now(),
	})
	return err
}

// waitTurn spaces sends at most SendsPerSecond apart (MKT-12), honouring ctx.
func (s *Service) waitTurn(ctx context.Context) error {
	s.sendMu.Lock()
	defer s.sendMu.Unlock()
	gap := time.Second / model.SendsPerSecond
	if wait := time.Until(s.lastSend.Add(gap)); wait > 0 {
		select {
		case <-time.After(wait):
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	s.lastSend = time.Now()
	return nil
}

func mailDomain(from string) string {
	if i := strings.LastIndex(from, "@"); i >= 0 {
		return strings.Trim(from[i+1:], "> ")
	}
	return "heartflint.app"
}
