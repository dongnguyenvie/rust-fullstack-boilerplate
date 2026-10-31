package biz

import (
	"context"

	"api/internal/enum"
	"api/module/notifications/model"
)

// CancelCampaignStore is what cancelling a campaign needs from storage.
type CancelCampaignStore interface {
	UpdateCampaignStore
}

// CancelCampaign is MKT-11: a scheduled campaign goes back to draft; a draft is cancelled for good.
type CancelCampaign struct {
	store  CancelCampaignStore
	d      Deps
	reader campaignReader
}

// NewCancelCampaign returns the use case.
func NewCancelCampaign(store CancelCampaignStore, d Deps) *CancelCampaign {
	return &CancelCampaign{store: store, d: d, reader: campaignReader{store}}
}

// Run cancels the campaign.
func (u *CancelCampaign) Run(ctx context.Context, actorID, id string, m Meta) (Campaign, error) {
	c, err := u.reader.find(ctx, id)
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
		if err := u.d.Jobs.Cancel(ctx, *c.DispatchJobID); err != nil {
			u.d.Log.WarnContext(ctx, "campaign job not removed", "campaign", id, "err", err)
		}
	}
	changes := map[string]any{"status": next, "dispatch_job_id": nil, "updated_at": u.d.Clock.Now()}
	if next == enum.CampaignStatusDraft {
		changes["scheduled_at"] = nil
	}
	ok, err := u.store.UpdateCampaignIf(ctx, id, c.Status, changes)
	if err != nil {
		return Campaign{}, err
	}
	if !ok {
		return Campaign{}, model.ErrCampaignNotEditable
	}
	auditCampaign(ctx, u.d.Audit, actorID, model.AuditActionCampaignCancel, id, map[string]any{"status": c.Status}, map[string]any{"status": next}, m)
	return u.reader.get(ctx, id)
}
