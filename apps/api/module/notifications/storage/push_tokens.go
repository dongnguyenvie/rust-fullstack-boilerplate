package storage

import (
	"context"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/module/notifications/model"
)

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
