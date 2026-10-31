// Package storage is the GORM implementation of the notifications biz store.
package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/notifications/biz"
	"api/module/notifications/model"
)

// Store is the GORM store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

func one[T any](q *gorm.DB) (T, bool, error) {
	var v T
	err := q.Take(&v).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return v, false, nil
	}
	return v, err == nil, err
}

// --- push tokens ---

// ReplaceToken frees the token from another member or device, then upserts the (member, device) row.
func (s *Store) ReplaceToken(ctx context.Context, t model.PushToken) error {
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("token = ? AND NOT (user_id = ? AND device_id = ?)", t.Token, t.UserID, t.DeviceID).
			Delete(&model.PushToken{}).Error; err != nil {
			return err
		}
		return tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}, {Name: "device_id"}},
			DoUpdates: clause.Assignments(map[string]any{"token": t.Token, "platform": t.Platform, "locale": t.Locale, "last_seen_at": t.LastSeenAt, "disabled_at": nil}),
		}).Create(&t).Error
	})
}

// DeleteToken removes a token of the member.
func (s *Store) DeleteToken(ctx context.Context, userID, token string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ? AND token = ?", userID, token).Delete(&model.PushToken{}).Error
}

// DeleteTokens drops the member's tokens, of one device when deviceID is set.
func (s *Store) DeleteTokens(ctx context.Context, userID, deviceID string) error {
	q := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID)
	if deviceID != "" {
		q = q.Where("device_id = ?", deviceID)
	}
	return q.Delete(&model.PushToken{}).Error
}

// DeleteStaleTokens removes tokens not seen since the cutoff.
func (s *Store) DeleteStaleTokens(ctx context.Context, cutoff time.Time) (int, error) {
	res := dbtx.Conn(ctx, s.db).Where("last_seen_at < ?", cutoff).Delete(&model.PushToken{})
	return int(res.RowsAffected), res.Error
}

// ActiveTokens lists the member's enabled tokens.
func (s *Store) ActiveTokens(ctx context.Context, userID string) ([]model.PushToken, error) {
	var out []model.PushToken
	err := dbtx.Conn(ctx, s.db).Where("user_id = ? AND disabled_at IS NULL", userID).Find(&out).Error
	return out, err
}

// DisableTokens marks tokens of dead devices.
func (s *Store) DisableTokens(ctx context.Context, tokens []string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.PushToken{}).Where("token IN ? AND disabled_at IS NULL", tokens).Update("disabled_at", at).Error
}

// UserLocale is the member's locale ("en" when unknown).
func (s *Store) UserLocale(ctx context.Context, userID string) (string, error) {
	var l string
	err := dbtx.Conn(ctx, s.db).Table("users").Select("locale").Where("id = ?", userID).Limit(1).Scan(&l).Error
	return l, err
}

// --- preferences ---

// GetPreferences reads the member's row.
func (s *Store) GetPreferences(ctx context.Context, userID string) (model.Preferences, bool, error) {
	return one[model.Preferences](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// SavePreferences upserts the row with the changed toggles.
func (s *Store) SavePreferences(ctx context.Context, userID string, changes map[string]any) (model.Preferences, error) {
	now := time.Now().UTC()
	row := model.DefaultPreferences(userID)
	row.UpdatedAt, row.CreatedAt = now, now
	if v, ok := changes["new_match"].(bool); ok {
		row.NewMatch = v
	}
	if v, ok := changes["new_message"].(bool); ok {
		row.NewMessage = v
	}
	if v, ok := changes["super_like"].(bool); ok {
		row.SuperLike = v
	}
	if v, ok := changes["account_updates"].(bool); ok {
		row.AccountUpdates = v
	}
	set := map[string]any{"updated_at": now}
	for k, v := range changes {
		set[k] = v
	}
	if err := dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "user_id"}}, DoUpdates: clause.Assignments(set)}).Create(&row).Error; err != nil {
		return row, err
	}
	out, _, err := s.GetPreferences(ctx, userID)
	return out, err
}

// DeletePreferences removes the member's row.
func (s *Store) DeletePreferences(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Delete(&model.Preferences{}).Error
}

// --- consent ---

// GetConsent reads the current consent.
func (s *Store) GetConsent(ctx context.Context, userID string) (model.Consent, bool, error) {
	return one[model.Consent](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
}

// SaveConsent upserts the state and appends the event.
func (s *Store) SaveConsent(ctx context.Context, c model.Consent, e model.ConsentEvent) error {
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}},
			DoUpdates: clause.Assignments(map[string]any{"opt_in": c.OptIn, "source": c.Source, "changed_at": c.ChangedAt}),
		}).Create(&c).Error; err != nil {
			return err
		}
		return tx.Create(&e).Error
	})
}

// UserExists reports a member row.
func (s *Store) UserExists(ctx context.Context, userID string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Table("users").Where("id = ?", userID).Count(&n).Error
	return n > 0, err
}

// IsSuppressed reports a suppressed address hash.
func (s *Store) IsSuppressed(ctx context.Context, emailHash string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Suppression{}).Where("email_hash = ?", emailHash).Count(&n).Error
	return n > 0, err
}

// AddSuppression records a suppressed address; an existing row stays.
func (s *Store) AddSuppression(ctx context.Context, sup model.Suppression) error {
	return dbtx.Conn(ctx, s.db).Clauses(clause.OnConflict{DoNothing: true}).Create(&sup).Error
}

// MarkOpened sets opened_at on the delivery with the provider message id.
func (s *Store) MarkOpened(ctx context.Context, messageID string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Delivery{}).Where("message_id = ? AND opened_at IS NULL", messageID).Update("opened_at", at).Error
}

// DeliveryUserID is the member of the delivery with this message id.
func (s *Store) DeliveryUserID(ctx context.Context, messageID string) (string, bool, error) {
	d, ok, err := one[model.Delivery](dbtx.Conn(ctx, s.db).Where("message_id = ?", messageID))
	return d.UserID, ok, err
}

// UserEmail is the member's address.
func (s *Store) UserEmail(ctx context.Context, userID string) (string, bool, error) {
	var e []string
	err := dbtx.Conn(ctx, s.db).Table("users").Select("email").Where("id = ?", userID).Limit(1).Scan(&e).Error
	if err != nil || len(e) == 0 {
		return "", false, err
	}
	return e[0], true, nil
}

// UserIDByEmail finds a member by address, ignoring case.
func (s *Store) UserIDByEmail(ctx context.Context, email string) (string, bool, error) {
	var id []string
	err := dbtx.Conn(ctx, s.db).Table("users").Select("id").Where("lower(email) = lower(?)", email).Limit(1).Scan(&id).Error
	if err != nil || len(id) == 0 {
		return "", false, err
	}
	return id[0], true, nil
}

// DeleteUserMarketing drops consent, its history and the deliveries of a purged member.
func (s *Store) DeleteUserMarketing(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		for _, m := range []any{&model.Consent{}, &model.ConsentEvent{}, &model.Delivery{}} {
			if err := tx.Where("user_id = ?", userID).Delete(m).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

// --- campaigns ---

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
	return one[model.Campaign](dbtx.Conn(ctx, s.db).Where("id = ?", id))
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

// AdminEmail is the address of an admin account.
func (s *Store) AdminEmail(ctx context.Context, adminID string) (string, bool, error) {
	var e []string
	err := dbtx.Conn(ctx, s.db).Table("admin_accounts").Select("email").Where("id = ?", adminID).Limit(1).Scan(&e).Error
	if err != nil || len(e) == 0 {
		return "", false, err
	}
	return e[0], true, nil
}

// --- deliveries ---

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
		Pluck("id", &out).Error
	return out, err
}

// FindDelivery finds a delivery.
func (s *Store) FindDelivery(ctx context.Context, id string) (model.Delivery, bool, error) {
	return one[model.Delivery](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// MailUser reads what a send needs about a member.
func (s *Store) MailUser(ctx context.Context, userID string) (model.MailUser, bool, error) {
	var rows []model.MailUser
	err := dbtx.Conn(ctx, s.db).Table("users").Select("id, email, first_name, locale, status, deleted_at, is_active, is_demo").
		Where("id = ?", userID).Limit(1).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return model.MailUser{}, false, err
	}
	return rows[0], true, nil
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
