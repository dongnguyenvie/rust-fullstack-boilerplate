package biz

import (
	"context"

	"api/internal/enum"
	"api/module/notifications/model"
)

// UpdateCampaignStore is what changing a campaign needs from storage.
type UpdateCampaignStore interface {
	CampaignReaderStore
	// UpdateCampaignIf applies the changes only while the campaign has this status.
	UpdateCampaignIf(ctx context.Context, id string, status enum.CampaignStatus, changes map[string]any) (bool, error)
}

// UpdateCampaign changes the content of a DRAFT (MKT-7); the whole content is sent again.
type UpdateCampaign struct {
	store  UpdateCampaignStore
	d      Deps
	reader campaignReader
}

// NewUpdateCampaign returns the use case.
func NewUpdateCampaign(store UpdateCampaignStore, d Deps) *UpdateCampaign {
	return &UpdateCampaign{store: store, d: d, reader: campaignReader{store}}
}

// Run saves the content and returns the campaign.
func (u *UpdateCampaign) Run(ctx context.Context, actorID, id string, in CampaignInput, m Meta) (Campaign, error) {
	cur, err := u.reader.find(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	cols := in.columns()
	cols["updated_at"] = u.d.Clock.Now()
	ok, err := u.store.UpdateCampaignIf(ctx, id, enum.CampaignStatusDraft, cols)
	if err != nil {
		return Campaign{}, err
	}
	if !ok {
		return Campaign{}, model.ErrCampaignNotEditable
	}
	auditCampaign(ctx, u.d.Audit, actorID, model.AuditActionCampaignUpdate, id,
		map[string]any{"name": cur.Name, "segment": cur.Segment}, map[string]any{"name": cols["name"], "segment": in.Segment}, m)
	return u.reader.get(ctx, id)
}
