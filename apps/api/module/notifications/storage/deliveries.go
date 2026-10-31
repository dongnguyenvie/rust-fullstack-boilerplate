package storage

import (
	"context"
	"time"

	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/notifications/model"
)

// CreateDeliveries inserts QUEUED deliveries, skipping existing (campaign, member) pairs.
func (s *Store) CreateDeliveries(ctx context.Context, ds []model.Delivery) error {
	if len(ds) == 0 {
		return nil
	}
	return dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{DoNothing: true}).Create(&ds).Error
}

// QueuedDeliveryIDs lists the QUEUED deliveries of a campaign for the members.
func (s *Store) QueuedDeliveryIDs(ctx context.Context, campaignID string, userIDs []string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).Where("campaign_id = ? AND user_id IN ? AND status = ?", campaignID, userIDs, model.DeliveryQueued).
		Order("user_id").Pluck("id", &out).Error
	return out, err
}

// FindDelivery finds a delivery.
func (s *Store) FindDelivery(ctx context.Context, id string) (model.Delivery, bool, error) {
	d, err := dbtx.First[model.Delivery](dbtx.Conn(ctx, s.db).Where("id = ?", id))
	if err != nil || d == nil {
		return model.Delivery{}, false, err
	}
	return *d, true, nil
}

// SentSince reports a SENT delivery to the member since a time other than excludeID.
func (s *Store) SentSince(ctx context.Context, userID string, since time.Time, excludeID string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).
		Where("user_id = ? AND status = ? AND sent_at >= ? AND id <> ?", userID, model.DeliverySent, since, excludeID).Count(&n).Error
	return n > 0, err
}

// SettleDelivery sets the final status of a QUEUED delivery.
func (s *Store) SettleDelivery(ctx context.Context, id, status string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).Where("id = ? AND status = ?", id, model.DeliveryQueued).Update("status", status).Error
}

// MarkSent records the send.
func (s *Store) MarkSent(ctx context.Context, id, messageID, locale string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).Where("id = ?", id).
		Updates(map[string]any{"status": model.DeliverySent, "sent_at": at, "message_id": messageID, "locale": locale}).Error
}

// CountDeliveries counts the deliveries of a campaign.
func (s *Store) CountDeliveries(ctx context.Context, campaignID string) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).Where("campaign_id = ?", campaignID).Count(&n).Error
	return int(n), err
}

// CountQueued counts the QUEUED deliveries of a campaign.
func (s *Store) CountQueued(ctx context.Context, campaignID string) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).Where("campaign_id = ? AND status = ?", campaignID, model.DeliveryQueued).Count(&n).Error
	return int(n), err
}

// StartDispatch moves a SCHEDULED or SENDING campaign to SENDING.
func (s *Store) StartDispatch(ctx context.Context, campaignID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Campaign{}).
		Where("id = ? AND status IN ?", campaignID, []enum.CampaignStatus{enum.CampaignStatusScheduled, enum.CampaignStatusSending}).
		Updates(map[string]any{"status": enum.CampaignStatusSending, "started_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}
