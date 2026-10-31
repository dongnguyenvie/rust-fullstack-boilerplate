package storage

import (
	"context"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/notifications/model"
)

// GetConsent reads the current consent.
func (s *Store) GetConsent(ctx context.Context, userID string) (model.Consent, bool, error) {
	c, err := dbtx.First[model.Consent](dbtx.Conn(ctx, s.db).Where("user_id = ?", userID))
	if err != nil || c == nil {
		return model.Consent{}, false, err
	}
	return *c, true, nil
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

// OptedIn are the members among userIDs whose consent is on.
func (s *Store) OptedIn(ctx context.Context, userIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(userIDs) == 0 {
		return out, nil
	}
	var got []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Consent{}).Where("user_id IN ? AND opt_in", userIDs).Pluck("user_id", &got).Error
	for _, id := range got {
		out[id] = true
	}
	return out, err
}

// IsSuppressed reports a suppressed address hash.
func (s *Store) IsSuppressed(ctx context.Context, emailHash string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Suppression{}).Where("email_hash = ?", emailHash).Count(&n).Error
	return n > 0, err
}

// SuppressedAmong are the address hashes among hashes that are suppressed.
func (s *Store) SuppressedAmong(ctx context.Context, hashes []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(hashes) == 0 {
		return out, nil
	}
	var got []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Suppression{}).Where("email_hash IN ?", hashes).Pluck("email_hash", &got).Error
	for _, h := range got {
		out[h] = true
	}
	return out, err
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
	d, err := dbtx.First[model.Delivery](dbtx.Conn(ctx, s.db).Where("message_id = ?", messageID))
	if err != nil || d == nil {
		return "", false, err
	}
	return d.UserID, true, nil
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
