// Package storage implements the admin module's persistence with GORM.
package storage

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"api/common/dbtx"
	"api/common/ids"
	"api/internal/enum"
	"api/module/admin/biz"
	"api/module/admin/model"
)

// Store implements every store interface of biz.
type Store struct{ db *gorm.DB }

var (
	_ biz.AuthStore     = (*Store)(nil)
	_ biz.AccountsStore = (*Store)(nil)
	_ biz.AuditStore    = (*Store)(nil)
	_ biz.MetricsStore  = (*Store)(nil)
)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

func (s *Store) tx(ctx context.Context, fn func(tx *gorm.DB) error) error {
	return dbtx.Conn(ctx, s.db).Transaction(fn)
}

// InTx implements biz.Tx: fn and every store or audit call made with its ctx commit together.
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return dbtx.Run(ctx, s.db, fn)
}

func first[T any](q *gorm.DB) (*T, error) {
	var row T
	err := q.Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}

// AccountByEmail implements biz.AuthStore.
func (s *Store) AccountByEmail(ctx context.Context, email string) (*model.Account, error) {
	return first[model.Account](s.db.WithContext(ctx).Where("email = ?", email))
}

// AccountByID implements biz.AuthStore.
func (s *Store) AccountByID(ctx context.Context, id string) (*model.Account, error) {
	return first[model.Account](s.db.WithContext(ctx).Where("id = ?", id))
}

// ByID implements biz.AccountsStore.
func (s *Store) ByID(ctx context.Context, id string) (*model.Account, error) {
	return s.AccountByID(ctx, id)
}

// SavePendingTotp implements biz.AuthStore.
func (s *Store) SavePendingTotp(ctx context.Context, id, secretEnc string) error {
	return s.db.WithContext(ctx).Model(&model.Account{}).Where("id = ?", id).
		Updates(map[string]any{"totp_pending_enc": secretEnc, "updated_at": time.Now().UTC()}).Error
}

// EnableTotp implements biz.AuthStore.
func (s *Store) EnableTotp(ctx context.Context, id, secretEnc string, codeHashes []string, at time.Time) (*model.Account, error) {
	var out model.Account
	err := s.tx(ctx, func(tx *gorm.DB) error {
		if err := tx.Where("admin_id = ?", id).Delete(&model.RecoveryCode{}).Error; err != nil {
			return err
		}
		codes := make([]model.RecoveryCode, len(codeHashes))
		for i, h := range codeHashes {
			codes[i] = model.RecoveryCode{ID: ids.New(), AdminID: id, CodeHash: h, CreatedAt: at}
		}
		if err := tx.Create(&codes).Error; err != nil {
			return err
		}
		if err := tx.Model(&model.Account{}).Where("id = ?", id).Updates(map[string]any{
			"totp_secret_enc": secretEnc, "totp_pending_enc": nil, "totp_enabled_at": at, "updated_at": at,
		}).Error; err != nil {
			return err
		}
		return tx.Where("id = ?", id).Take(&out).Error
	})
	return &out, err
}

// UseRecoveryCode implements biz.AuthStore. Single use: the update only matches an unused code.
func (s *Store) UseRecoveryCode(ctx context.Context, adminID, codeHash string, at time.Time) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.RecoveryCode{}).
		Where("admin_id = ? AND code_hash = ? AND used_at IS NULL", adminID, codeHash).
		Update("used_at", at)
	return res.RowsAffected == 1, res.Error
}

// SaveFailures implements biz.AuthStore.
func (s *Store) SaveFailures(ctx context.Context, id string, attempts int, windowStart, lockedUntil *time.Time) error {
	return s.db.WithContext(ctx).Model(&model.Account{}).Where("id = ?", id).Updates(map[string]any{
		"failed_attempts": attempts, "failed_window_start": windowStart, "locked_until": lockedUntil,
		"updated_at": time.Now().UTC(),
	}).Error
}

// CreateSession implements biz.AuthStore.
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

// SessionByRefreshHash implements biz.AuthStore.
func (s *Store) SessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error) {
	return first[model.Session](s.db.WithContext(ctx).
		Where("refresh_token_hash = ? OR previous_refresh_token_hash = ?", hash, hash))
}

// RotateSession implements biz.AuthStore.
func (s *Store) RotateSession(ctx context.Context, id, oldHash, newHash string, at time.Time, ip, ua string) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.Session{}).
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

// RevokeSession implements biz.AuthStore.
func (s *Store) RevokeSession(ctx context.Context, id string, at time.Time) error {
	return s.db.WithContext(ctx).Model(&model.Session{}).Where("id = ? AND revoked_at IS NULL", id).
		Update("revoked_at", at).Error
}

// RevokeOtherSessions implements biz.AuthStore.
func (s *Store) RevokeOtherSessions(ctx context.Context, adminID, keepID string, at time.Time) error {
	return revokeOthers(s.db.WithContext(ctx), adminID, keepID, at)
}

func revokeOthers(tx *gorm.DB, adminID, keepID string, at time.Time) error {
	return tx.Model(&model.Session{}).
		Where("admin_id = ? AND revoked_at IS NULL AND id <> ?", adminID, keepID).
		Update("revoked_at", at).Error
}

// ChangePassword implements biz.AuthStore.
func (s *Store) ChangePassword(ctx context.Context, adminID, keepSessionID, hash string, at time.Time) error {
	return s.tx(ctx, func(tx *gorm.DB) error {
		if err := tx.Model(&model.Account{}).Where("id = ?", adminID).Updates(map[string]any{
			"password_hash": hash, "must_change_password": false, "updated_at": at,
		}).Error; err != nil {
			return err
		}
		return revokeOthers(tx, adminID, keepSessionID, at)
	})
}

// LiveAccount implements biz.AuthStore.
func (s *Store) LiveAccount(ctx context.Context, adminID, sessionID string, now time.Time) (*model.Account, error) {
	var live int64
	err := s.db.WithContext(ctx).Model(&model.Session{}).
		Where("id = ? AND admin_id = ? AND revoked_at IS NULL AND expires_at > ?", sessionID, adminID, now).
		Count(&live).Error
	if err != nil || live == 0 {
		return nil, err
	}
	return first[model.Account](s.db.WithContext(ctx).
		Where("id = ? AND status = ?", adminID, string(enum.AdminStatusActive)))
}

// List implements biz.AccountsStore.
func (s *Store) List(ctx context.Context) ([]model.Account, error) {
	var rows []model.Account
	err := dbtx.Conn(ctx, s.db).Order("created_at asc").Find(&rows).Error
	return rows, err
}

// Create implements biz.AccountsStore.
func (s *Store) Create(ctx context.Context, a *model.Account) error {
	err := dbtx.Conn(ctx, s.db).Create(a).Error
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return model.ErrEmailInUse
	}
	return err
}

func (s *Store) update(ctx context.Context, id string, at time.Time, set map[string]any, extra func(tx *gorm.DB) error) (*model.Account, error) {
	var out model.Account
	err := s.tx(ctx, func(tx *gorm.DB) error {
		set["updated_at"] = at
		if err := tx.Model(&model.Account{}).Where("id = ?", id).Updates(set).Error; err != nil {
			return err
		}
		if extra != nil {
			if err := extra(tx); err != nil {
				return err
			}
		}
		return tx.Where("id = ?", id).Take(&out).Error
	})
	return &out, err
}

func revokeAll(id string, at time.Time) func(tx *gorm.DB) error {
	return func(tx *gorm.DB) error {
		return tx.Model(&model.Session{}).Where("admin_id = ? AND revoked_at IS NULL", id).Update("revoked_at", at).Error
	}
}

// SetRole implements biz.AccountsStore.
func (s *Store) SetRole(ctx context.Context, id, role string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at, map[string]any{"role": role}, nil)
}

// CountOtherActiveAdmins implements biz.AccountsStore.
func (s *Store) CountOtherActiveAdmins(ctx context.Context, id string) (int64, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Account{}).
		Where("role = ? AND status = ? AND id <> ?", string(enum.RoleNameAdmin), string(enum.AdminStatusActive), id).
		Count(&n).Error
	return n, err
}

// Disable implements biz.AccountsStore.
func (s *Store) Disable(ctx context.Context, id string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at, map[string]any{"status": string(enum.AdminStatusDisabled)}, revokeAll(id, at))
}

// Enable implements biz.AccountsStore.
func (s *Store) Enable(ctx context.Context, id string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at, map[string]any{
		"status": string(enum.AdminStatusActive), "failed_attempts": 0, "failed_window_start": nil, "locked_until": nil,
	}, nil)
}

// ResetTotp implements biz.AccountsStore.
func (s *Store) ResetTotp(ctx context.Context, id string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at,
		map[string]any{"totp_secret_enc": nil, "totp_pending_enc": nil, "totp_enabled_at": nil},
		func(tx *gorm.DB) error {
			if err := tx.Where("admin_id = ?", id).Delete(&model.RecoveryCode{}).Error; err != nil {
				return err
			}
			return revokeAll(id, at)(tx)
		})
}
