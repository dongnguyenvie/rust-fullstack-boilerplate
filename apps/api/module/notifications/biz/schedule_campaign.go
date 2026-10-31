package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
)

// ScheduleCampaignStore is what scheduling a campaign needs from storage.
type ScheduleCampaignStore interface {
	UpdateCampaignStore
}

// ScheduleCampaign queues the delayed dispatch (MKT-11).
type ScheduleCampaign struct {
	store  ScheduleCampaignStore
	d      Deps
	reader campaignReader
}

// NewScheduleCampaign returns the use case.
func NewScheduleCampaign(store ScheduleCampaignStore, d Deps) *ScheduleCampaign {
	return &ScheduleCampaign{store: store, d: d, reader: campaignReader{store}}
}

// Run schedules the draft at `at` (now when it is a minute late or less).
func (u *ScheduleCampaign) Run(ctx context.Context, actorID, id string, at time.Time, m Meta) (Campaign, error) {
	c, err := u.reader.find(ctx, id)
	if err != nil {
		return Campaign{}, err
	}
	if c.Status != enum.CampaignStatusDraft {
		return Campaign{}, model.ErrCampaignNotEditable
	}
	now := u.d.Clock.Now()
	// A minute of slack so "send now" from a slow form is not refused.
	if at.Before(now.Add(-time.Minute)) || at.After(now.AddDate(0, 0, model.MaxScheduleAheadDays)) {
		return Campaign{}, model.ErrInvalidSchedule
	}
	payload, _ := json.Marshal(model.DispatchJob{CampaignID: id})
	jobID := fmt.Sprintf("campaign-%s-%d", id, at.UnixMilli())
	delay := max(0, at.Sub(now))
	if _, err := u.d.Jobs.EnqueueIn(ctx, delay, model.JobCampaignDispatch, payload, queue.WithID(jobID)); err != nil {
		return Campaign{}, err
	}
	scheduled := at
	if scheduled.Before(now) {
		scheduled = now
	}
	ok, err := u.store.UpdateCampaignIf(ctx, id, enum.CampaignStatusDraft, map[string]any{
		"status": enum.CampaignStatusScheduled, "scheduled_at": scheduled, "dispatch_job_id": jobID, "updated_at": now,
	})
	if err != nil {
		return Campaign{}, err
	}
	if !ok {
		_ = u.d.Jobs.Cancel(ctx, jobID)
		return Campaign{}, model.ErrCampaignNotEditable
	}
	auditCampaign(ctx, u.d.Audit, actorID, model.AuditActionCampaignSchedule, id,
		map[string]any{"status": c.Status}, map[string]any{"status": enum.CampaignStatusScheduled, "scheduledAt": at.UTC().Format(time.RFC3339)}, m)
	return u.reader.get(ctx, id)
}
