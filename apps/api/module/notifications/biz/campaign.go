package biz

import (
	"context"
	"strings"

	"api/component/audit"
	"api/internal/enum"
	"api/module/notifications/model"
)

// CampaignReaderStore is what reading a campaign with its stats needs from storage.
type CampaignReaderStore interface {
	FindCampaign(ctx context.Context, id string) (model.Campaign, bool, error)
	CampaignStats(ctx context.Context, ids []string) (map[string]model.CampaignStats, error)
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

// campaignReader is the step the campaign use cases share: find one campaign, with or without its stats.
type campaignReader struct{ store CampaignReaderStore }

// find is the campaign, or ErrCampaignNotFound.
func (r campaignReader) find(ctx context.Context, id string) (model.Campaign, error) {
	c, ok, err := r.store.FindCampaign(ctx, id)
	if err != nil {
		return c, err
	}
	if !ok {
		return c, model.ErrCampaignNotFound
	}
	return c, nil
}

// get is the campaign with its stats.
func (r campaignReader) get(ctx context.Context, id string) (Campaign, error) {
	c, err := r.find(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	stats, err := r.store.CampaignStats(ctx, []string{id})
	if err != nil {
		return Campaign{}, err
	}
	return Campaign{Campaign: c, Stats: stats[id]}, nil
}

func auditCampaign(ctx context.Context, w audit.Writer, actorID, action, id string, before, after any, m Meta) {
	_ = w.Write(ctx, audit.Event{
		ActorID: actorID, Action: action, EntityType: model.AuditEntityCampaign, EntityID: id,
		BeforeState: before, AfterState: after, ActorIP: m.IP, UserAgent: m.UserAgent,
	})
}
