package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/module/auth/model"
	"api/module/auth/port"
)

// CreateSession implements biz.SignInStore.
func (s *Store) CreateSession(ctx context.Context, row model.Session, maxSessions int) ([]string, error) {
	var dropped []string
	err := s.InTx(ctx, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
		var replaced []string
		if err := tx.Model(&model.Session{}).Where("user_id = ? AND device_id = ?", row.UserID, row.DeviceID).
			Pluck("id", &replaced).Error; err != nil {
			return err
		}
		if err := tx.Where("user_id = ? AND device_id = ?", row.UserID, row.DeviceID).Delete(&model.Session{}).Error; err != nil {
			return err
		}
		var active []string
		if err := tx.Model(&model.Session{}).Where("user_id = ? AND revoked_at IS NULL AND expires_at > ?", row.UserID, row.CreatedAt).
			Order("last_used_at ASC").Pluck("id", &active).Error; err != nil {
			return err
		}
		overflow := active[:max(0, len(active)-(maxSessions-1))]
		if len(overflow) > 0 {
			if err := tx.Model(&model.Session{}).Where("id IN ?", overflow).
				Updates(map[string]any{"revoked_at": row.CreatedAt, "updated_at": row.CreatedAt}).Error; err != nil {
				return err
			}
		}
		if err := tx.Create(&row).Error; err != nil {
			return err
		}
		dropped = append(append(dropped, replaced...), overflow...)
		return nil
	})
	return dropped, err
}

// FindSessionByRefreshHash implements biz.RefreshSessionStore.
func (s *Store) FindSessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error) {
	return dbtx.First[model.Session](dbtx.Conn(ctx, s.db).Where("refresh_token_hash = ? OR previous_refresh_token_hash = ?", hash, hash))
}

// RotateSession implements biz.RefreshSessionStore.
func (s *Store) RotateSession(ctx context.Context, id, oldHash, newHash string, expiresAt, now time.Time, meta port.ClientMeta) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Session{}).
		Where("id = ? AND refresh_token_hash = ? AND revoked_at IS NULL", id, oldHash).
		Updates(map[string]any{
			"previous_refresh_token_hash": oldHash, "refresh_token_hash": newHash, "expires_at": expiresAt,
			"last_used_at": now, "ip": optional(meta.IP), "user_agent": optional(meta.UserAgent), "updated_at": now,
		})
	return res.RowsAffected == 1, res.Error
}

// FindSession implements biz.SignOutStore.
func (s *Store) FindSession(ctx context.Context, id string) (*model.Session, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.Session](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// FindLiveSession implements biz.ValidateMemberTokenStore.
func (s *Store) FindLiveSession(ctx context.Context, id string, now time.Time) (*model.Session, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.Session](dbtx.Conn(ctx, s.db).Where("id = ? AND revoked_at IS NULL AND expires_at > ?", id, now))
}

// RevokeSession implements biz.SignOutStore.
func (s *Store) RevokeSession(ctx context.Context, id string, now time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Session{}).Where("id = ? AND revoked_at IS NULL", id).
		Updates(map[string]any{"revoked_at": now, "updated_at": now}).Error
}

// RevokeOwnSession implements biz.RevokeSessionStore.
func (s *Store) RevokeOwnSession(ctx context.Context, userID, id string, now time.Time) (bool, error) {
	if !ids.Valid(id) {
		return false, nil
	}
	res := dbtx.Conn(ctx, s.db).Model(&model.Session{}).Where("id = ? AND user_id = ? AND revoked_at IS NULL", id, userID).
		Updates(map[string]any{"revoked_at": now, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// RevokeAllSessions implements biz.SignOutEverywhereStore.
func (s *Store) RevokeAllSessions(ctx context.Context, userID string, now time.Time) ([]string, error) {
	var live []string
	err := s.InTx(ctx, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
		if err := tx.Model(&model.Session{}).Where("user_id = ? AND revoked_at IS NULL", userID).Pluck("id", &live).Error; err != nil {
			return err
		}
		return tx.Model(&model.Session{}).Where("user_id = ? AND revoked_at IS NULL", userID).
			Updates(map[string]any{"revoked_at": now, "updated_at": now}).Error
	})
	return live, err
}

// ListActiveSessions implements biz.MySessionsStore.
func (s *Store) ListActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error) {
	var rows []model.Session
	err := dbtx.Conn(ctx, s.db).Where("user_id = ? AND revoked_at IS NULL AND expires_at > ?", userID, now).
		Order("last_used_at DESC").Find(&rows).Error
	return rows, err
}
