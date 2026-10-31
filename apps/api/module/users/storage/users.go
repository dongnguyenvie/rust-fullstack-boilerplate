package storage

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/lib/pq"
	"gorm.io/gorm/clause"

	"api/common/dbtx"
	"api/common/ids"
	"api/internal/enum"
	"api/module/users/biz"
	"api/module/users/model"
)

func conflict(err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return errors.Join(biz.ErrConflict, err)
	}
	return err
}

// FindUser implements the users reads of every use case.
func (s *Store) FindUser(ctx context.Context, id string) (*model.User, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return dbtx.First[model.User](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// FindUserByEmail implements biz.MembersStore.
func (s *Store) FindUserByEmail(ctx context.Context, email string) (*model.User, error) {
	return dbtx.First[model.User](dbtx.Conn(ctx, s.db).Where("email = ?", email))
}

// UpdateUser sets columns (snake_case) and updated_at; a unique violation is biz.ErrConflict.
func (s *Store) UpdateUser(ctx context.Context, id string, fields map[string]any) error {
	values := make(map[string]any, len(fields)+1)
	for k, v := range fields {
		if arr, ok := v.(biz.TextArray); ok {
			v = pq.StringArray(arr)
		}
		values[k] = v
	}
	values["updated_at"] = time.Now().UTC()
	return conflict(dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("id = ?", id).Updates(values).Error)
}

// EmailTaken reports the address on another member's users row.
func (s *Store) EmailTaken(ctx context.Context, userID, email string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("email = ? AND id <> ?", email, userID).Count(&n).Error
	return n > 0, err
}

// ConfirmBirthday implements biz.ConfirmBirthdayStore.
func (s *Store) ConfirmBirthday(ctx context.Context, id string, birthday, now time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("id = ? AND birthday_confirmed_at IS NULL", id).
		Updates(map[string]any{"birthday": birthday, "birthday_confirmed_at": now, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// CompleteOnboarding implements biz.CompleteOnboardingStore.
func (s *Store) CompleteOnboarding(ctx context.Context, id string, now time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.User{}).
		Where("id = ? AND onboarding_completed_at IS NULL AND status = ?", id, string(enum.MemberStatusOnboarding)).
		Updates(map[string]any{"status": string(enum.MemberStatusActive), "onboarding_completed_at": now, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// FindUsers implements biz.MembersStore.
func (s *Store) FindUsers(ctx context.Context, userIDs []string) ([]model.User, error) {
	valid := make([]string, 0, len(userIDs))
	for _, id := range userIDs {
		if ids.Valid(id) {
			valid = append(valid, id)
		}
	}
	if len(valid) == 0 {
		return nil, nil
	}
	var rows []model.User
	err := dbtx.Conn(ctx, s.db).Where("id IN ?", valid).Find(&rows).Error
	return rows, err
}

// TransitionStatus implements biz.MembersStore.
func (s *Store) TransitionStatus(ctx context.Context, id, from, to string, now time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.User{}).Where("id = ? AND status = ?", id, from).
		Updates(map[string]any{"status": to, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// SuspendedBefore implements biz.MembersStore.
func (s *Store) SuspendedBefore(ctx context.Context, now time.Time, limit int) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.User{}).
		Where("status = ? AND suspended_until IS NOT NULL AND suspended_until < ?", string(enum.MemberStatusSuspended), now).
		Order("suspended_until ASC").Limit(limit).Pluck("id", &out).Error
	return out, err
}

// MarkDeleted implements biz.DeleteAccountStore.
func (s *Store) MarkDeleted(ctx context.Context, userID string, now, purgeAfter time.Time, reason *string) (bool, error) {
	ok := false
	err := dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
		u, err := dbtx.First[model.User](tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", userID))
		if err != nil || u == nil || u.Status == string(enum.MemberStatusDeleted) {
			return err
		}
		ok = true
		return tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{
			"status": string(enum.MemberStatusDeleted), "deleted_at": now, "purge_after": purgeAfter,
			"deletion_reason": reason, "status_before_deletion": u.Status, "updated_at": now,
		}).Error
	})
	return ok, err
}

// MarkDeletedUnderage implements biz.DeleteUnderageStore.
func (s *Store) MarkDeletedUnderage(ctx context.Context, userID string, hashes []string, blockUntil, now time.Time) error {
	return dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
		for _, h := range hashes {
			err := tx.Clauses(clause.OnConflict{
				Columns: []clause.Column{{Name: "value_hash"}}, DoUpdates: clause.AssignmentColumns([]string{"expires_at"}),
			}).Create(&model.UnderageBlock{ValueHash: h, ExpiresAt: blockUntil, CreatedAt: now}).Error
			if err != nil {
				return err
			}
		}
		return tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{
			"status": string(enum.MemberStatusDeleted), "deleted_at": now, "purge_after": now,
			"status_before_deletion": nil, "updated_at": now,
		}).Error
	})
}

// AnyUnderageBlock implements biz.UnderageStore.
func (s *Store) AnyUnderageBlock(ctx context.Context, hashes []string, now time.Time) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.UnderageBlock{}).Where("value_hash IN ? AND expires_at > ?", hashes, now).Count(&n).Error
	return n > 0, err
}

// Restore implements biz.RestoreAccountStore.
func (s *Store) Restore(ctx context.Context, userID, status string) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.User{}).
		Where("id = ? AND status = ? AND purged_at IS NULL", userID, string(enum.MemberStatusDeleted)).
		Updates(map[string]any{
			"status": status, "deleted_at": nil, "purge_after": nil, "deletion_reason": nil,
			"status_before_deletion": nil, "updated_at": time.Now().UTC(),
		})
	return res.RowsAffected > 0, res.Error
}

// OverduePurges implements biz.PurgeSweepStore.
func (s *Store) OverduePurges(ctx context.Context, before time.Time, limit int) ([]model.User, error) {
	var rows []model.User
	err := dbtx.Conn(ctx, s.db).Select("id", "purge_after").
		Where("status = ? AND purged_at IS NULL AND purge_after < ?", string(enum.MemberStatusDeleted), before).
		Order("purge_after ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// PurgeUser implements biz.PurgeAccountStore: the data exports, passport and recents go, the users
// row becomes a tombstone.
func (s *Store) PurgeUser(ctx context.Context, userID string) error {
	return dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
		for _, row := range []any{&model.DataExport{}, &model.Passport{}, &model.PassportRecent{}} {
			if err := tx.Where("user_id = ?", userID).Delete(row).Error; err != nil {
				return err
			}
		}
		now := time.Now().UTC()
		return tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{
			"email": model.PurgedEmail(userID), "phone": nil, "name": nil, "first_name": nil, "birthday": nil,
			"birthday_confirmed_at": nil, "gender": nil, "interested_in": pq.StringArray{}, "lat": nil, "lng": nil,
			"location_updated_at": nil, "deletion_reason": nil, "purged_at": now, "updated_at": now,
		}).Error
	})
}
