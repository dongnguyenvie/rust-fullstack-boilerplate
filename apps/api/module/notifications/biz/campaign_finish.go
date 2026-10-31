package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// CampaignFinishStore is what marking a campaign finished needs from storage.
type CampaignFinishStore interface {
	CountQueued(ctx context.Context, campaignID string) (int, error)
	UpdateCampaignIf(ctx context.Context, id string, status enum.CampaignStatus, changes map[string]any) (bool, error)
}

// finishIfDone marks the campaign SENT once nothing is queued; the dispatch and the sends share it.
func finishIfDone(ctx context.Context, store CampaignFinishStore, campaignID string, now time.Time) error {
	n, err := store.CountQueued(ctx, campaignID)
	if err != nil || n > 0 {
		return err
	}
	_, err = store.UpdateCampaignIf(ctx, campaignID, enum.CampaignStatusSending, map[string]any{
		"status": enum.CampaignStatusSent, "finished_at": now,
	})
	return err
}
