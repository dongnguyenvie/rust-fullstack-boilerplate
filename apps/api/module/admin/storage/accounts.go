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
	"api/module/admin/model"
)

// AccountByEmail returns nil, nil for an unknown account.
func (s *Store) AccountByEmail(ctx context.Context, email string) (*model.Account, error) {
	return dbtx.First[model.Account](dbtx.Conn(ctx, s.db).Where("email = ?", email))
}

// AccountByID returns nil, nil for an unknown account.
func (s *Store) AccountByID(ctx context.Context, id string) (*model.Account, error) {
	return dbtx.First[model.Account](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ByID is AccountByID for the account use cases.
func (s *Store) ByID(ctx context.Context, id string) (*model.Account, error) {
	return s.AccountByID(ctx, id)
}

// SavePendingTotp stores the secret of an authenticator that is not confirmed yet.
func (s *Store) SavePendingTotp(ctx context.Context, id, secretEnc string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Account{}).Where("id = ?", id).
		Updates(map[string]any{"totp_pending_enc": secretEnc, "updated_at": time.Now().UTC()}).Error
}

// EnableTotp replaces the recovery codes and activates the pending secret in one transaction.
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

// UseRecoveryCode is single use: the update only matches an unused code.
func (s *Store) UseRecoveryCode(ctx context.Context, adminID, codeHash string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.RecoveryCode{}).
		Where("admin_id = ? AND code_hash = ? AND used_at IS NULL", adminID, codeHash).
		Update("used_at", at)
	return res.RowsAffected == 1, res.Error
}

// CountFailure adds a failure: one UPDATE counts and reads (ADM-15), so concurrent wrong attempts never all see
// a count below the limit. SET reads the old row, so both CASEs test the window as it was.
func (s *Store) CountFailure(ctx context.Context, id string, now, windowFloor time.Time) (int, error) {
	var out struct{ FailedAttempts int }
	res := dbtx.Conn(ctx, s.db).Raw(`UPDATE admin_accounts SET
		failed_attempts = CASE WHEN failed_window_start > ? THEN failed_attempts + 1 ELSE 1 END,
		failed_window_start = CASE WHEN failed_window_start > ? THEN failed_window_start ELSE ? END,
		updated_at = ?
		WHERE id = ? RETURNING failed_attempts`, windowFloor, windowFloor, now, now, id).Scan(&out)
	if res.Error != nil {
		return 0, res.Error
	}
	if res.RowsAffected == 0 {
		return 0, gorm.ErrRecordNotFound
	}
	return out.FailedAttempts, nil
}

// Lock locks the account until until and clears the failure count.
func (s *Store) Lock(ctx context.Context, id string, until, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Account{}).Where("id = ?", id).Updates(map[string]any{
		"failed_attempts": 0, "failed_window_start": nil, "locked_until": until, "updated_at": at,
	}).Error
}

// ClaimTotpStep claims a step: the update only matches a later step, so of two requests with one code exactly
// one claims it (ACC-82).
func (s *Store) ClaimTotpStep(ctx context.Context, id string, step int64) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Account{}).
		Where("id = ? AND (totp_last_step IS NULL OR totp_last_step < ?)", id, step).
		Update("totp_last_step", step)
	return res.RowsAffected == 1, res.Error
}

// ChangePassword stores the hash, clears must-change and revokes the other sessions.
func (s *Store) ChangePassword(ctx context.Context, adminID, keepSessionID, hash string, at time.Time) error {
	return s.tx(ctx, func(tx *gorm.DB) error {
		if err := tx.Model(&model.Account{}).Where("id = ?", adminID).Updates(map[string]any{
			"password_hash": hash, "must_change_password": false, "updated_at": at,
		}).Error; err != nil {
			return err
		}
		return tx.Model(&model.Session{}).
			Where("admin_id = ? AND revoked_at IS NULL AND id <> ?", adminID, keepSessionID).
			Update("revoked_at", at).Error
	})
}

// List returns every account, oldest first.
func (s *Store) List(ctx context.Context) ([]model.Account, error) {
	var rows []model.Account
	err := dbtx.Conn(ctx, s.db).Order("created_at asc").Find(&rows).Error
	return rows, err
}

// Create returns model.ErrEmailInUse for a duplicate email.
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

// SetRole changes the role of an account.
func (s *Store) SetRole(ctx context.Context, id, role string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at, map[string]any{"role": role}, nil)
}

// CountOtherActiveAdmins counts the active admins besides id.
func (s *Store) CountOtherActiveAdmins(ctx context.Context, id string) (int64, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Account{}).
		Where("role = ? AND status = ? AND id <> ?", string(enum.RoleNameAdmin), string(enum.AdminStatusActive), id).
		Count(&n).Error
	return n, err
}

// Disable disables the account and revokes its sessions.
func (s *Store) Disable(ctx context.Context, id string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at, map[string]any{"status": string(enum.AdminStatusDisabled)}, revokeAll(id, at))
}

// Enable reactivates the account and clears its lock.
func (s *Store) Enable(ctx context.Context, id string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at, map[string]any{
		"status": string(enum.AdminStatusActive), "failed_attempts": 0, "failed_window_start": nil, "locked_until": nil,
	}, nil)
}

// ResetTotp clears the authenticator and the recovery codes and revokes the sessions.
func (s *Store) ResetTotp(ctx context.Context, id string, at time.Time) (*model.Account, error) {
	return s.update(ctx, id, at,
		map[string]any{"totp_secret_enc": nil, "totp_pending_enc": nil, "totp_enabled_at": nil, "totp_last_step": nil},
		func(tx *gorm.DB) error {
			if err := tx.Where("admin_id = ?", id).Delete(&model.RecoveryCode{}).Error; err != nil {
				return err
			}
			return revokeAll(id, at)(tx)
		})
}
