package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/notifications/model"
)

// CreateCampaign inserts a campaign.
func (s *Store) CreateCampaign(ctx context.Context, c model.Campaign) error {
	return dbtx.Conn(ctx, s.db).Create(&c).Error
}

// UpdateCampaign applies column changes.
func (s *Store) UpdateCampaign(ctx context.Context, id string, changes map[string]any) error {
	changes["updated_at"] = time.Now().UTC()
	return dbtx.Conn(ctx, s.db).Model(&model.Campaign{}).Where("id = ?", id).Updates(changes).Error
}

// UpdateCampaignIf applies the changes while the campaign has the status.
func (s *Store) UpdateCampaignIf(ctx context.Context, id string, status enum.CampaignStatus, changes map[string]any) (bool, error) {
	if _, ok := changes["updated_at"]; !ok {
		changes["updated_at"] = time.Now().UTC()
	}
	res := dbtx.Conn(ctx, s.db).Model(&model.Campaign{}).Where("id = ? AND status = ?", id, status).Updates(changes)
	return res.RowsAffected > 0, res.Error
}

// FindCampaign finds a campaign.
func (s *Store) FindCampaign(ctx context.Context, id string) (model.Campaign, bool, error) {
	c, err := dbtx.First[model.Campaign](dbtx.Conn(ctx, s.db).Where("id = ?", id))
	if err != nil || c == nil {
		return model.Campaign{}, false, err
	}
	return *c, true, nil
}

// ListCampaigns lists newest first below afterID.
func (s *Store) ListCampaigns(ctx context.Context, afterID string, limit int) ([]model.Campaign, error) {
	q := dbtx.Conn(ctx, s.db).Order("id DESC").Limit(limit)
	if afterID != "" {
		q = q.Where("id < ?", afterID)
	}
	var out []model.Campaign
	return out, q.Find(&out).Error
}

// CampaignStats counts deliveries per campaign (MKT-18).
func (s *Store) CampaignStats(ctx context.Context, ids []string) (map[string]model.CampaignStats, error) {
	out := make(map[string]model.CampaignStats, len(ids))
	for _, id := range ids {
		out[id] = model.CampaignStats{}
	}
	if len(ids) == 0 {
		return out, nil
	}
	var rows []struct {
		CampaignID string
		Status     string
		N          int
		Opened     int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).
		Select("campaign_id, status, count(*) AS n, count(opened_at) AS opened").
		Where("campaign_id IN ?", ids).Group("campaign_id, status").Scan(&rows).Error
	for _, r := range rows {
		st := out[r.CampaignID]
		st.Recipients += r.N
		st.Opened += r.Opened
		switch r.Status {
		case model.DeliveryQueued:
			st.Queued += r.N
		case model.DeliverySent:
			st.Sent += r.N
		case model.DeliverySkipped:
			st.Skipped += r.N
		case model.DeliveryFailed:
			st.Failed += r.N
		}
		out[r.CampaignID] = st
	}
	return out, err
}
