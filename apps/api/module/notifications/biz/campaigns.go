package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/common/paging"
	"api/component/audit"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
)

type campaignStore interface {
	CreateCampaign(ctx context.Context, c model.Campaign) error
	// UpdateCampaign applies column changes to a campaign.
	UpdateCampaign(ctx context.Context, id string, changes map[string]any) error
	// UpdateCampaignIf applies the changes only while the campaign has this status.
	UpdateCampaignIf(ctx context.Context, id string, status enum.CampaignStatus, changes map[string]any) (bool, error)
	FindCampaign(ctx context.Context, id string) (model.Campaign, bool, error)
	// ListCampaigns returns campaigns newest first with an id below afterID (ids are time-ordered).
	ListCampaigns(ctx context.Context, afterID string, limit int) ([]model.Campaign, error)
	CampaignStats(ctx context.Context, ids []string) (map[string]model.CampaignStats, error)
	// AudienceCount is MKT-8: the eligible audience of a segment right now, before the frequency cap.
	AudienceCount(ctx context.Context, segment enum.CampaignSegment) (int, error)
	AdminEmail(ctx context.Context, adminID string) (string, bool, error)
}

// Campaign is a campaign with its delivery counts.
type Campaign struct {
	model.Campaign
	Stats model.CampaignStats
}

// CampaignInput is the whole content of a campaign (MKT-7): both locales required, plain text body.
type CampaignInput struct {
	Name       string
	Segment    enum.CampaignSegment
	SubjectEn  string
	SubjectVi  string
	PreviewEn  string
	PreviewVi  string
	BodyEn     string
	BodyVi     string
	CtaLabelEn string
	CtaLabelVi string
	CtaURL     string
}

func blank(v string) *string {
	if v = strings.TrimSpace(v); v == "" {
		return nil
	}
	return &v
}

func (in CampaignInput) columns() map[string]any {
	return map[string]any{
		"name": strings.TrimSpace(in.Name), "segment": in.Segment,
		"subject_en": strings.TrimSpace(in.SubjectEn), "subject_vi": strings.TrimSpace(in.SubjectVi),
		"preview_en": strings.TrimSpace(in.PreviewEn), "preview_vi": strings.TrimSpace(in.PreviewVi),
		"body_en": strings.TrimSpace(in.BodyEn), "body_vi": strings.TrimSpace(in.BodyVi),
		"cta_label_en": blank(in.CtaLabelEn), "cta_label_vi": blank(in.CtaLabelVi), "cta_url": blank(in.CtaURL),
	}
}

func (s *Service) auditCampaign(ctx context.Context, actorID, action, id string, before, after any, m Meta) {
	_ = s.audit.Write(ctx, audit.Event{
		ActorID: actorID, Action: action, EntityType: model.AuditEntityCampaign, EntityID: id,
		BeforeState: before, AfterState: after, ActorIP: m.IP, UserAgent: m.UserAgent,
	})
}

// CreateCampaign makes a DRAFT (MKT-7).
func (s *Service) CreateCampaign(ctx context.Context, actorID string, in CampaignInput, m Meta) (Campaign, error) {
	now := s.clock.Now()
	c := model.Campaign{
		ID: ids.New(), Name: strings.TrimSpace(in.Name), Segment: in.Segment, Status: enum.CampaignStatusDraft,
		SubjectEn: strings.TrimSpace(in.SubjectEn), SubjectVi: strings.TrimSpace(in.SubjectVi),
		PreviewEn: strings.TrimSpace(in.PreviewEn), PreviewVi: strings.TrimSpace(in.PreviewVi),
		BodyEn: strings.TrimSpace(in.BodyEn), BodyVi: strings.TrimSpace(in.BodyVi),
		CtaLabelEn: blank(in.CtaLabelEn), CtaLabelVi: blank(in.CtaLabelVi), CtaURL: blank(in.CtaURL),
		CreatedByID: &actorID, CreatedAt: now, UpdatedAt: now,
	}
	if err := s.store.CreateCampaign(ctx, c); err != nil {
		return Campaign{}, err
	}
	s.auditCampaign(ctx, actorID, model.AuditActionCampaignCreate, c.ID, nil, map[string]any{"name": c.Name, "segment": c.Segment}, m)
	return s.GetCampaign(ctx, c.ID)
}

// UpdateCampaign changes the content of a DRAFT (MKT-7); the whole content is sent again.
func (s *Service) UpdateCampaign(ctx context.Context, actorID, id string, in CampaignInput, m Meta) (Campaign, error) {
	cur, err := s.findCampaign(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	cols := in.columns()
	cols["updated_at"] = s.clock.Now()
	ok, err := s.store.UpdateCampaignIf(ctx, id, enum.CampaignStatusDraft, cols)
	if err != nil {
		return Campaign{}, err
	}
	if !ok {
		return Campaign{}, model.ErrCampaignNotEditable
	}
	s.auditCampaign(ctx, actorID, model.AuditActionCampaignUpdate, id,
		map[string]any{"name": cur.Name, "segment": cur.Segment}, map[string]any{"name": cols["name"], "segment": in.Segment}, m)
	return s.GetCampaign(ctx, id)
}

// ScheduleCampaign queues the delayed dispatch (MKT-11).
func (s *Service) ScheduleCampaign(ctx context.Context, actorID, id string, at time.Time, m Meta) (Campaign, error) {
	c, err := s.findCampaign(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	if c.Status != enum.CampaignStatusDraft {
		return Campaign{}, model.ErrCampaignNotEditable
	}
	now := s.clock.Now()
	// A minute of slack so "send now" from a slow form is not refused.
	if at.Before(now.Add(-time.Minute)) || at.After(now.AddDate(0, 0, model.MaxScheduleAheadDays)) {
		return Campaign{}, model.ErrInvalidSchedule
	}
	payload, _ := json.Marshal(dispatchJob{CampaignID: id})
	jobID := fmt.Sprintf("campaign-%s-%d", id, at.UnixMilli())
	delay := max(0, at.Sub(now))
	if _, err := s.jobs.EnqueueIn(ctx, delay, JobCampaignDispatch, payload, queue.WithID(jobID)); err != nil {
		return Campaign{}, err
	}
	scheduled := at
	if scheduled.Before(now) {
		scheduled = now
	}
	ok, err := s.store.UpdateCampaignIf(ctx, id, enum.CampaignStatusDraft, map[string]any{
		"status": enum.CampaignStatusScheduled, "scheduled_at": scheduled, "dispatch_job_id": jobID, "updated_at": now,
	})
	if err != nil {
		return Campaign{}, err
	}
	if !ok {
		_ = s.jobs.Cancel(ctx, jobID)
		return Campaign{}, model.ErrCampaignNotEditable
	}
	s.auditCampaign(ctx, actorID, model.AuditActionCampaignSchedule, id,
		map[string]any{"status": c.Status}, map[string]any{"status": enum.CampaignStatusScheduled, "scheduledAt": at.UTC().Format(time.RFC3339)}, m)
	return s.GetCampaign(ctx, id)
}

// CancelCampaign is MKT-11: a scheduled campaign goes back to draft; a draft is cancelled for good.
func (s *Service) CancelCampaign(ctx context.Context, actorID, id string, m Meta) (Campaign, error) {
	c, err := s.findCampaign(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	var next enum.CampaignStatus
	switch c.Status {
	case enum.CampaignStatusScheduled:
		next = enum.CampaignStatusDraft
	case enum.CampaignStatusDraft:
		next = enum.CampaignStatusCancelled
	default:
		return Campaign{}, model.ErrCampaignNotEditable
	}
	if c.DispatchJobID != nil {
		// The dispatch re-checks the status, so a job that cannot be removed does nothing anyway.
		if err := s.jobs.Cancel(ctx, *c.DispatchJobID); err != nil {
			s.log.WarnContext(ctx, "campaign job not removed", "campaign", id, "err", err)
		}
	}
	changes := map[string]any{"status": next, "dispatch_job_id": nil, "updated_at": s.clock.Now()}
	if next == enum.CampaignStatusDraft {
		changes["scheduled_at"] = nil
	}
	ok, err := s.store.UpdateCampaignIf(ctx, id, c.Status, changes)
	if err != nil {
		return Campaign{}, err
	}
	if !ok {
		return Campaign{}, model.ErrCampaignNotEditable
	}
	s.auditCampaign(ctx, actorID, model.AuditActionCampaignCancel, id, map[string]any{"status": c.Status}, map[string]any{"status": next}, m)
	return s.GetCampaign(ctx, id)
}

func (s *Service) findCampaign(ctx context.Context, id string) (model.Campaign, error) {
	c, ok, err := s.store.FindCampaign(ctx, id)
	if err != nil {
		return c, err
	}
	if !ok {
		return c, model.ErrCampaignNotFound
	}
	return c, nil
}

// GetCampaign is one campaign with its stats.
func (s *Service) GetCampaign(ctx context.Context, id string) (Campaign, error) {
	c, err := s.findCampaign(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	stats, err := s.store.CampaignStats(ctx, []string{id})
	if err != nil {
		return Campaign{}, err
	}
	return Campaign{Campaign: c, Stats: stats[id]}, nil
}

// ListCampaigns is the keyset page for the admin console (ADM-34); ids are time-ordered, newest first.
func (s *Service) ListCampaigns(ctx context.Context, in paging.Input) (paging.Page[Campaign], error) {
	size := min(in.Size(), model.MaxPageSize)
	after := ""
	if in.After != "" {
		var cur struct {
			ID string `json:"id"`
		}
		if err := paging.Decode(in.After, &cur); err != nil || cur.ID == "" {
			return paging.Page[Campaign]{}, apperror.BadRequest(apperror.CodeInvalidCursor, "")
		}
		after = cur.ID
	}
	rows, err := s.store.ListCampaigns(ctx, after, size+1)
	if err != nil {
		return paging.Page[Campaign]{}, err
	}
	cs := make([]Campaign, len(rows))
	idList := make([]string, len(rows))
	for i, r := range rows {
		cs[i], idList[i] = Campaign{Campaign: r}, r.ID
	}
	stats, err := s.store.CampaignStats(ctx, idList)
	if err != nil {
		return paging.Page[Campaign]{}, err
	}
	for i := range cs {
		cs[i].Stats = stats[cs[i].ID]
	}
	return paging.Build(cs, paging.Input{First: size, After: in.After}, func(c Campaign) any { return map[string]string{"id": c.ID} })
}

// AudienceSize is MKT-8: the members a segment would reach right now.
func (s *Service) AudienceSize(ctx context.Context, segment enum.CampaignSegment) (int, error) {
	return s.store.AudienceCount(ctx, segment)
}

// campaignProps are the template data of a campaign in one locale (MKT-7, MKT-10): the localized
// copy with `{firstName}` filled in, and the unsubscribe page link.
func (s *Service) campaignProps(c model.Campaign, locale, firstName, unsubToken string) templates.Data {
	vi := locale == "vi"
	pick := func(en, vn string) string {
		if vi {
			return vn
		}
		return en
	}
	opt := func(en, vn *string) string {
		if p := pick(deref(en), deref(vn)); p != "" {
			return p
		}
		return ""
	}
	name := strings.TrimSpace(firstName)
	if name == "" {
		name = map[bool]string{true: "bạn", false: "there"}[vi]
	}
	fill := func(t string) string { return strings.ReplaceAll(t, "{firstName}", name) }
	subject := pick(c.SubjectEn, c.SubjectVi)
	preview := pick(c.PreviewEn, c.PreviewVi)
	if preview == "" {
		preview = subject
	}
	prefix := ""
	if vi {
		prefix = "/vi"
	}
	return templates.Data{
		"locale": map[bool]string{true: "vi", false: "en"}[vi], "subject": fill(subject), "preview": fill(preview),
		"body":     strings.TrimSpace(fill(pick(c.BodyEn, c.BodyVi))),
		"ctaLabel": opt(c.CtaLabelEn, c.CtaLabelVi), "ctaUrl": deref(c.CtaURL),
		"unsubscribeUrl": strings.TrimRight(s.cfg.PublicWebURL, "/") + prefix + "/unsubscribe?token=" + queryEscape(unsubToken),
	}
}

func deref(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

// CampaignPreview is the rendered email in one locale (MKT-13).
type CampaignPreview struct{ Subject, HTML string }

// PreviewCampaign renders a campaign without sending it.
func (s *Service) PreviewCampaign(ctx context.Context, id, locale string) (CampaignPreview, error) {
	c, err := s.findCampaign(ctx, id)
	if err != nil {
		return CampaignPreview{}, err
	}
	r, err := s.mail.Renderer().Render("marketing-campaign", s.campaignProps(c, locale, "", s.SignUnsubscribe("test-"+id)))
	if err != nil {
		return CampaignPreview{}, err
	}
	return CampaignPreview{Subject: r.Subject, HTML: r.HTML}, nil
}

// TestSendCampaign is MKT-13: to the admin's own address, `[TEST]` subject, inert unsubscribe link,
// no stats.
func (s *Service) TestSendCampaign(ctx context.Context, actorID, id, locale string, m Meta) error {
	c, err := s.findCampaign(ctx, id)
	if err != nil {
		return err
	}
	to, ok, err := s.store.AdminEmail(ctx, actorID)
	if err != nil {
		return err
	}
	if !ok || to == "" {
		return model.ErrNoTestRecipient
	}
	props := s.campaignProps(c, locale, "", s.SignUnsubscribe("test-"+id))
	props["subject"] = "[TEST] " + fmt.Sprint(props["subject"])
	if err := s.mail.Send(ctx, "marketing-campaign", to, props, templates.From(s.cfg.MarketingFrom)); err != nil {
		return err
	}
	s.auditCampaign(ctx, actorID, model.AuditActionCampaignTest, id, nil, map[string]any{"locale": locale}, m)
	return nil
}
