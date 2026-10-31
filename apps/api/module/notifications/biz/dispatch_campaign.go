package biz

import (
	"context"
	"encoding/json"
	"time"

	"api/common/ids"
	"api/component/queue"
	"api/module/notifications/model"
)

// DispatchCampaignStore is what the dispatch needs from storage.
type DispatchCampaignStore interface {
	audienceStore
	CampaignFinishStore
	// StartDispatch moves a SCHEDULED or SENDING campaign to SENDING and reports whether it did.
	StartDispatch(ctx context.Context, campaignID string, at time.Time) (bool, error)
	FindCampaign(ctx context.Context, id string) (model.Campaign, bool, error)
	// UpdateCampaign applies column changes to a campaign.
	UpdateCampaign(ctx context.Context, id string, changes map[string]any) error
	// CreateDeliveries inserts QUEUED deliveries, skipping (campaign, member) pairs that exist.
	CreateDeliveries(ctx context.Context, ds []model.Delivery) error
	QueuedDeliveryIDs(ctx context.Context, campaignID string, userIDs []string) ([]string, error)
	CountDeliveries(ctx context.Context, campaignID string) (int, error)
}

// DispatchCampaign is the delayed dispatch of a campaign (MKT-12): one delivery per eligible
// member (idempotent on retry), then one send job each. The send jobs are spread through the
// queue, SendsPerSecond apart, so the rate holds however many workers run.
type DispatchCampaign struct {
	store    DispatchCampaignStore
	d        Deps
	audience audience
}

// NewDispatchCampaign returns the use case.
func NewDispatchCampaign(store DispatchCampaignStore, d Deps) *DispatchCampaign {
	return &DispatchCampaign{store: store, d: d, audience: audience{store, d}}
}

// Handle is the model.JobCampaignDispatch handler.
func (u *DispatchCampaign) Handle(ctx context.Context, job queue.Job) error {
	var j model.DispatchJob
	if err := json.Unmarshal(job.Payload, &j); err != nil {
		return queue.Permanent(err)
	}
	return u.Run(ctx, j.CampaignID)
}

// Run creates the deliveries of the campaign and queues their sends.
func (u *DispatchCampaign) Run(ctx context.Context, campaignID string) error {
	now := u.d.Clock.Now()
	started, err := u.store.StartDispatch(ctx, campaignID, now)
	if err != nil || !started {
		return err
	}
	c, ok, err := u.store.FindCampaign(ctx, campaignID)
	if err != nil || !ok {
		return err
	}
	after, sendIndex := "", 0
	for {
		batch, err := u.audience.page(ctx, c.Segment, after, model.DispatchBatch)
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
		if err := u.store.CreateDeliveries(ctx, ds); err != nil {
			return err
		}
		queued, err := u.store.QueuedDeliveryIDs(ctx, c.ID, uids)
		if err != nil {
			return err
		}
		for _, id := range queued {
			payload, _ := json.Marshal(model.SendJob{DeliveryID: id})
			if _, err := u.d.Jobs.EnqueueIn(ctx, model.ScheduleSendDelay(sendIndex), model.JobCampaignSend, payload, queue.WithID("send-"+id)); err != nil {
				return err
			}
			sendIndex++
		}
		if len(batch) < model.DispatchBatch {
			break
		}
	}
	n, err := u.store.CountDeliveries(ctx, c.ID)
	if err != nil {
		return err
	}
	if err := u.store.UpdateCampaign(ctx, c.ID, map[string]any{"recipient_count": n}); err != nil {
		return err
	}
	u.d.Log.InfoContext(ctx, "campaign dispatched", "campaign", c.ID, "recipients", n)
	return finishIfDone(ctx, u.store, c.ID, u.d.Clock.Now())
}
