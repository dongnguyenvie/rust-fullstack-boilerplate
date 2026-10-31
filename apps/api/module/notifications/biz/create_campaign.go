package biz

import (
	"context"
	"strings"

	"api/common/ids"
	"api/internal/enum"
	"api/module/notifications/model"
)

// CreateCampaignStore is what creating a campaign needs from storage.
type CreateCampaignStore interface {
	CampaignReaderStore
	CreateCampaign(ctx context.Context, c model.Campaign) error
}

// CreateCampaign makes a DRAFT (MKT-7).
type CreateCampaign struct {
	store  CreateCampaignStore
	d      Deps
	reader campaignReader
}

// NewCreateCampaign returns the use case.
func NewCreateCampaign(store CreateCampaignStore, d Deps) *CreateCampaign {
	return &CreateCampaign{store: store, d: d, reader: campaignReader{store}}
}

// Run saves the draft and returns it.
func (u *CreateCampaign) Run(ctx context.Context, actorID string, in CampaignInput, m Meta) (Campaign, error) {
	now := u.d.Clock.Now()
	c := model.Campaign{
		ID: ids.New(), Name: strings.TrimSpace(in.Name), Segment: in.Segment, Status: enum.CampaignStatusDraft,
		SubjectEn: strings.TrimSpace(in.SubjectEn), SubjectVi: strings.TrimSpace(in.SubjectVi),
		PreviewEn: strings.TrimSpace(in.PreviewEn), PreviewVi: strings.TrimSpace(in.PreviewVi),
		BodyEn: strings.TrimSpace(in.BodyEn), BodyVi: strings.TrimSpace(in.BodyVi),
		CtaLabelEn: blank(in.CtaLabelEn), CtaLabelVi: blank(in.CtaLabelVi), CtaURL: blank(in.CtaURL),
		CreatedByID: &actorID, CreatedAt: now, UpdatedAt: now,
	}
	if err := u.store.CreateCampaign(ctx, c); err != nil {
		return Campaign{}, err
	}
	auditCampaign(ctx, u.d.Audit, actorID, model.AuditActionCampaignCreate, c.ID, nil, map[string]any{"name": c.Name, "segment": c.Segment}, m)
	return u.reader.get(ctx, c.ID)
}
