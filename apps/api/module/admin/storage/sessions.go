package storage

import (
	"context"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/admin/model"
)

// CreateSession stores sess and resets the failure counters and last sign-in of its admin.
func (s *Store) CreateSession(ctx context.Context, sess *model.Session, at time.Time) error {
	return s.tx(ctx, func(tx *gorm.DB) error {
		if err := tx.Model(&model.Account{}).Where("id = ?", sess.AdminID).Updates(map[string]any{
			"last_sign_in_at": at, "failed_attempts": 0, "failed_window_start": nil, "locked_until": nil,
			"updated_at": at,
		}).Error; err != nil {
			return err
		}
		return tx.Create(sess).Error
	})
}

// SessionByRefreshHash finds the session whose current or previous refresh hash matches.
func (s *Store) SessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error) {
	return dbtx.First[model.Session](dbtx.Conn(ctx, s.db).
		Where("refresh_token_hash = ? OR previous_refresh_token_hash = ?", hash, hash))
}

// RotateSession swaps oldHash for newHash while the session is unrevoked; false if it moved.
func (s *Store) RotateSession(ctx context.Context, id, oldHash, newHash string, at time.Time, ip, ua string) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Session{}).
		Where("id = ? AND refresh_token_hash = ? AND revoked_at IS NULL", id, oldHash).
		Updates(map[string]any{
			"previous_refresh_token_hash": oldHash, "refresh_token_hash": newHash,
			"last_used_at": at, "ip": nullable(ip), "user_agent": nullable(ua),
		})
	return res.RowsAffected == 1, res.Error
}

func nullable(s string) any {
	if s == "" {
		return nil
	}
	return s
}

// RevokeSession revokes one session; a revoked one stays as it is.
func (s *Store) RevokeSession(ctx context.Context, id string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Session{}).Where("id = ? AND revoked_at IS NULL", id).
		Update("revoked_at", at).Error
}

// LiveAccount returns the admin of a session that is unrevoked and unexpired, or nil.
func (s *Store) LiveAccount(ctx context.Context, adminID, sessionID string, now time.Time) (*model.Account, error) {
	var live int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Session{}).
		Where("id = ? AND admin_id = ? AND revoked_at IS NULL AND expires_at > ?", sessionID, adminID, now).
		Count(&live).Error
	if err != nil || live == 0 {
		return nil, err
	}
	return dbtx.First[model.Account](dbtx.Conn(ctx, s.db).
		Where("id = ? AND status = ?", adminID, string(enum.AdminStatusActive)))
}
