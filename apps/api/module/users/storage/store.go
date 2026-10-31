// Package storage is the GORM implementation of the users biz Store.
package storage

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/lib/pq"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/common/ids"
	"api/internal/enum"
	adminport "api/module/admin/port"
	"api/module/users/biz"
	"api/module/users/model"
	"api/module/users/port"
)

// Store implements biz.Store on Postgres.
type Store struct {
	db *gorm.DB
}

var _ biz.Store = (*Store)(nil)

// New returns the store.
func New(db *gorm.DB) *Store { return &Store{db: db} }

func conflict(err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return errors.Join(biz.ErrConflict, err)
	}
	return err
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

func lockIdentities(tx *gorm.DB, userID string) error {
	// Serialises identity changes of one member so two unlinks cannot remove the last two.
	return tx.Exec("SELECT pg_advisory_xact_lock(hashtext(?))", "identities:"+userID).Error
}

// Member.

// FindUser implements biz.MemberStore.
func (s *Store) FindUser(ctx context.Context, id string) (*model.User, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return first[model.User](s.db.WithContext(ctx).Where("id = ?", id))
}

// FindUserByEmail implements biz.MemberStore.
func (s *Store) FindUserByEmail(ctx context.Context, email string) (*model.User, error) {
	return first[model.User](s.db.WithContext(ctx).Where("email = ?", email))
}

// UpdateUser implements biz.MemberStore.
func (s *Store) UpdateUser(ctx context.Context, id string, fields map[string]any) error {
	values := make(map[string]any, len(fields)+1)
	for k, v := range fields {
		if arr, ok := v.(biz.TextArray); ok {
			v = pq.StringArray(arr)
		}
		values[k] = v
	}
	values["updated_at"] = time.Now().UTC()
	return s.db.WithContext(ctx).Model(&model.User{}).Where("id = ?", id).Updates(values).Error
}

// ConfirmBirthday implements biz.MemberStore.
func (s *Store) ConfirmBirthday(ctx context.Context, id string, birthday, now time.Time) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.User{}).Where("id = ? AND birthday_confirmed_at IS NULL", id).
		Updates(map[string]any{"birthday": birthday, "birthday_confirmed_at": now, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// CompleteOnboarding implements biz.MemberStore.
func (s *Store) CompleteOnboarding(ctx context.Context, id string, now time.Time) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.User{}).
		Where("id = ? AND onboarding_completed_at IS NULL AND status = ?", id, string(enum.MemberStatusOnboarding)).
		Updates(map[string]any{"status": string(enum.MemberStatusActive), "onboarding_completed_at": now, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// FindUsers implements biz.MemberStore.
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
	err := s.db.WithContext(ctx).Where("id IN ?", valid).Find(&rows).Error
	return rows, err
}

// TransitionStatus implements biz.MemberStore.
func (s *Store) TransitionStatus(ctx context.Context, id, from, to string, now time.Time) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.User{}).Where("id = ? AND status = ?", id, from).
		Updates(map[string]any{"status": to, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// SuspendedBefore implements biz.MemberStore.
func (s *Store) SuspendedBefore(ctx context.Context, now time.Time, limit int) ([]string, error) {
	var out []string
	err := s.db.WithContext(ctx).Model(&model.User{}).
		Where("status = ? AND suspended_until IS NOT NULL AND suspended_until < ?", string(enum.MemberStatusSuspended), now).
		Order("suspended_until ASC").Limit(limit).Pluck("id", &out).Error
	return out, err
}

// IdentityChangesSince implements biz.MemberStore.
func (s *Store) IdentityChangesSince(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error) {
	var rows []struct {
		UserID    string
		ChangedAt time.Time
	}
	err := s.db.WithContext(ctx).Model(&model.Identity{}).
		Select("user_id, MAX(updated_at) AS changed_at").Group("user_id").
		Having("MAX(updated_at) > ?", since).Order("changed_at ASC").Limit(limit).Scan(&rows).Error
	out := make([]port.IdentityStamp, len(rows))
	for i, r := range rows {
		out[i] = port.IdentityStamp{UserID: r.UserID, ChangedAt: r.ChangedAt}
	}
	return out, err
}

// Identities.

// ListIdentities implements biz.IdentityStore.
func (s *Store) ListIdentities(ctx context.Context, userID string) ([]model.Identity, error) {
	var rows []model.Identity
	err := s.db.WithContext(ctx).Where("user_id = ?", userID).Order("created_at ASC").Find(&rows).Error
	return rows, err
}

// FindIdentityBySubject implements biz.IdentityStore.
func (s *Store) FindIdentityBySubject(ctx context.Context, provider, subject string) (*model.Identity, error) {
	return first[model.Identity](s.db.WithContext(ctx).Where("provider = ? AND provider_user_id = ?", provider, subject))
}

// CreateIdentity implements biz.IdentityStore.
func (s *Store) CreateIdentity(ctx context.Context, i model.Identity) error {
	return conflict(s.db.WithContext(ctx).Create(&i).Error)
}

// contactEmail is ACC-23: the email identity first, then Google, Apple, Facebook.
func contactEmail(identities []model.Identity) string {
	for _, p := range []enum.AuthProvider{enum.AuthProviderEmail, enum.AuthProviderGoogle, enum.AuthProviderApple, enum.AuthProviderFacebook} {
		for _, i := range identities {
			if i.Provider == string(p) && i.Email != nil && *i.Email != "" {
				return *i.Email
			}
		}
	}
	return ""
}

// UnlinkIdentity implements biz.IdentityStore.
func (s *Store) UnlinkIdentity(ctx context.Context, userID, identityID string) (*model.Identity, error) {
	var removed model.Identity
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockIdentities(tx, userID); err != nil {
			return err
		}
		var identities []model.Identity
		if err := tx.Where("user_id = ?", userID).Find(&identities).Error; err != nil {
			return err
		}
		idx := -1
		for i := range identities {
			if identities[i].ID == identityID {
				idx = i
			}
		}
		if idx < 0 {
			return model.ErrNotFound
		}
		if len(identities) <= 1 {
			return model.ErrLastIdentity
		}
		removed = identities[idx]
		if err := tx.Delete(&model.Identity{}, "id = ?", removed.ID).Error; err != nil {
			return err
		}
		rest := append(append([]model.Identity{}, identities[:idx]...), identities[idx+1:]...)
		fields := map[string]any{"updated_at": time.Now().UTC()}
		if email := contactEmail(rest); email != "" {
			fields["email"] = email
		} else if removed.Provider != string(enum.AuthProviderPhone) {
			// No email left (only a phone remains): the placeholder (ACC-152).
			fields["email"] = model.PhoneUserEmail(userID)
		}
		if removed.Provider == string(enum.AuthProviderPhone) {
			fields["phone"] = nil
		}
		return tx.Model(&model.User{}).Where("id = ?", userID).Updates(fields).Error
	})
	if err != nil {
		return nil, err
	}
	return &removed, nil
}

// EmailTaken implements biz.IdentityStore.
func (s *Store) EmailTaken(ctx context.Context, userID, email string) (bool, error) {
	var n int64
	err := s.db.WithContext(ctx).Model(&model.Identity{}).
		Where("user_id <> ? AND ((provider = ? AND provider_user_id = ?) OR email = ?)", userID, string(enum.AuthProviderEmail), email, email).
		Count(&n).Error
	if err != nil || n > 0 {
		return n > 0, err
	}
	err = s.db.WithContext(ctx).Model(&model.User{}).Where("email = ? AND id <> ?", email, userID).Count(&n).Error
	return n > 0, err
}

// PhoneTaken implements biz.IdentityStore.
func (s *Store) PhoneTaken(ctx context.Context, userID, phone string) (bool, error) {
	var n int64
	err := s.db.WithContext(ctx).Model(&model.Identity{}).
		Where("provider = ? AND provider_user_id = ? AND user_id <> ?", string(enum.AuthProviderPhone), phone, userID).Count(&n).Error
	return n > 0, err
}

// SetEmailIdentity implements biz.IdentityStore.
func (s *Store) SetEmailIdentity(ctx context.Context, userID, email string, now time.Time) (string, string, error) {
	var previous, locale string
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockIdentities(tx, userID); err != nil {
			return err
		}
		var u model.User
		if err := tx.Where("id = ?", userID).Take(&u).Error; err != nil {
			return err
		}
		locale, previous = u.Locale, u.Email
		current, err := first[model.Identity](tx.Where("user_id = ? AND provider = ?", userID, string(enum.AuthProviderEmail)))
		if err != nil {
			return err
		}
		if current != nil {
			if current.Email != nil {
				previous = *current.Email
			}
			err = tx.Model(&model.Identity{}).Where("id = ?", current.ID).
				Updates(map[string]any{"provider_user_id": email, "email": email, "email_verified": true, "updated_at": now}).Error
		} else {
			err = tx.Create(&model.Identity{
				ID: ids.New(), UserID: userID, Provider: string(enum.AuthProviderEmail), ProviderUserID: email,
				Email: &email, EmailVerified: true, CreatedAt: now, UpdatedAt: now,
			}).Error
		}
		if err != nil {
			return err
		}
		// ACC-23: the email identity is the contact address.
		return tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{"email": email, "updated_at": now}).Error
	})
	return previous, locale, conflict(err)
}

// SetPhoneIdentity implements biz.IdentityStore.
func (s *Store) SetPhoneIdentity(ctx context.Context, userID, phone string, now time.Time) (string, string, error) {
	var previous, locale string
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockIdentities(tx, userID); err != nil {
			return err
		}
		current, err := first[model.Identity](tx.Where("user_id = ? AND provider = ?", userID, string(enum.AuthProviderPhone)))
		if err != nil {
			return err
		}
		if current != nil {
			previous = current.ProviderUserID
			err = tx.Model(&model.Identity{}).Where("id = ?", current.ID).
				Updates(map[string]any{"provider_user_id": phone, "updated_at": now}).Error
		} else {
			err = tx.Create(&model.Identity{
				ID: ids.New(), UserID: userID, Provider: string(enum.AuthProviderPhone), ProviderUserID: phone, CreatedAt: now, UpdatedAt: now,
			}).Error
		}
		if err != nil {
			return err
		}
		if err := tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{"phone": phone, "updated_at": now}).Error; err != nil {
			return err
		}
		return tx.Model(&model.User{}).Where("id = ?", userID).Pluck("locale", &locale).Error
	})
	return previous, locale, conflict(err)
}

// Deletion.

// MarkDeleted implements biz.DeletionStore.
func (s *Store) MarkDeleted(ctx context.Context, userID string, now, purgeAfter time.Time, reason *string) (bool, error) {
	ok := false
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		u, err := first[model.User](tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", userID))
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

// MarkDeletedUnderage implements biz.DeletionStore.
func (s *Store) MarkDeletedUnderage(ctx context.Context, userID string, hashes []string, blockUntil, now time.Time) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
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

// AppleGrantOf implements biz.DeletionStore.
func (s *Store) AppleGrantOf(ctx context.Context, userID string) (string, string, bool, error) {
	i, err := first[model.Identity](s.db.WithContext(ctx).
		Where("user_id = ? AND provider = ? AND refresh_token_enc IS NOT NULL AND client_id IS NOT NULL", userID, string(enum.AuthProviderApple)))
	if err != nil || i == nil {
		return "", "", false, err
	}
	return *i.RefreshTokenEnc, *i.ClientID, true, nil
}

// Restore implements biz.DeletionStore.
func (s *Store) Restore(ctx context.Context, userID, status string) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.User{}).
		Where("id = ? AND status = ? AND purged_at IS NULL", userID, string(enum.MemberStatusDeleted)).
		Updates(map[string]any{
			"status": status, "deleted_at": nil, "purge_after": nil, "deletion_reason": nil,
			"status_before_deletion": nil, "updated_at": time.Now().UTC(),
		})
	return res.RowsAffected > 0, res.Error
}

// OverduePurges implements biz.DeletionStore.
func (s *Store) OverduePurges(ctx context.Context, before time.Time, limit int) ([]model.User, error) {
	var rows []model.User
	err := s.db.WithContext(ctx).Select("id", "purge_after").
		Where("status = ? AND purged_at IS NULL AND purge_after < ?", string(enum.MemberStatusDeleted), before).
		Order("purge_after ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// PurgeUser implements biz.PurgeStore.
func (s *Store) PurgeUser(ctx context.Context, userID string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, table := range []string{"sessions", "identities", "consents", "data_exports", "passports", "passport_recents"} {
			if err := tx.Exec("DELETE FROM "+table+" WHERE user_id = ?", userID).Error; err != nil {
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

// Data exports.

// LatestExport implements biz.ExportStore.
func (s *Store) LatestExport(ctx context.Context, userID string) (*model.DataExport, error) {
	return first[model.DataExport](s.db.WithContext(ctx).Where("user_id = ?", userID).Order("requested_at DESC"))
}

// LatestCountedExport implements biz.ExportStore.
func (s *Store) LatestCountedExport(ctx context.Context, userID string) (*model.DataExport, error) {
	return first[model.DataExport](s.db.WithContext(ctx).
		Where("user_id = ? AND status <> ?", userID, string(enum.DataExportStatusFailed)).Order("requested_at DESC"))
}

// CreateExport implements biz.ExportStore.
func (s *Store) CreateExport(ctx context.Context, row model.DataExport) error {
	return s.db.WithContext(ctx).Create(&row).Error
}

// FindExport implements biz.ExportStore.
func (s *Store) FindExport(ctx context.Context, id string) (*model.DataExport, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return first[model.DataExport](s.db.WithContext(ctx).Where("id = ?", id))
}

// MarkExportReady implements biz.ExportStore.
func (s *Store) MarkExportReady(ctx context.Context, id string, readyAt, expiresAt time.Time, key, bucket string, size int64) error {
	return s.db.WithContext(ctx).Model(&model.DataExport{}).Where("id = ?", id).Updates(map[string]any{
		"status": string(enum.DataExportStatusReady), "ready_at": readyAt, "expires_at": expiresAt,
		"storage_key": key, "bucket": bucket, "size_bytes": size,
	}).Error
}

// MarkExportFailed implements biz.ExportStore.
func (s *Store) MarkExportFailed(ctx context.Context, id string) error {
	return s.db.WithContext(ctx).Model(&model.DataExport{}).
		Where("id = ? AND status = ?", id, string(enum.DataExportStatusPending)).
		Update("status", string(enum.DataExportStatusFailed)).Error
}

// DueExports implements biz.ExportStore.
func (s *Store) DueExports(ctx context.Context, now time.Time, limit int) ([]model.DataExport, error) {
	var rows []model.DataExport
	err := s.db.WithContext(ctx).Where("status = ? AND expires_at <= ?", string(enum.DataExportStatusReady), now).
		Limit(limit).Find(&rows).Error
	return rows, err
}

// MarkExportExpired implements biz.ExportStore.
func (s *Store) MarkExportExpired(ctx context.Context, id string) error {
	return s.db.WithContext(ctx).Model(&model.DataExport{}).Where("id = ?", id).
		Updates(map[string]any{"status": string(enum.DataExportStatusExpired), "storage_key": nil, "bucket": nil}).Error
}

// ExportsOf implements biz.ExportStore.
func (s *Store) ExportsOf(ctx context.Context, userID string) ([]model.DataExport, error) {
	var rows []model.DataExport
	err := s.db.WithContext(ctx).Where("user_id = ?", userID).Find(&rows).Error
	return rows, err
}

// ListConsents implements biz.ExportStore.
func (s *Store) ListConsents(ctx context.Context, userID string) ([]model.Consent, error) {
	var rows []model.Consent
	err := s.db.WithContext(ctx).Where("user_id = ?", userID).Order("accepted_at ASC").Find(&rows).Error
	return rows, err
}

// Passport.

// FindPassport implements biz.PassportStore.
func (s *Store) FindPassport(ctx context.Context, userID string) (*model.Passport, error) {
	return first[model.Passport](s.db.WithContext(ctx).Where("user_id = ?", userID))
}

// DeletePassport implements biz.PassportStore.
func (s *Store) DeletePassport(ctx context.Context, userID string) error {
	return s.db.WithContext(ctx).Delete(&model.Passport{}, "user_id = ?", userID).Error
}

// ListRecents implements biz.PassportStore.
func (s *Store) ListRecents(ctx context.Context, userID string, limit int) ([]model.PassportRecent, error) {
	var rows []model.PassportRecent
	err := s.db.WithContext(ctx).Where("user_id = ?", userID).Order("used_at DESC").Limit(limit).Find(&rows).Error
	return rows, err
}

// SetPassport implements biz.PassportStore.
func (s *Store) SetPassport(ctx context.Context, p model.Passport, keepRecents int) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"place_id", "lat", "lng", "set_at"}),
		}).Create(&p).Error
		if err != nil {
			return err
		}
		err = tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}, {Name: "place_id"}},
			DoUpdates: clause.AssignmentColumns([]string{"used_at"}),
		}).Create(&model.PassportRecent{UserID: p.UserID, PlaceID: p.PlaceID, UsedAt: p.SetAt, CreatedAt: p.SetAt}).Error
		if err != nil {
			return err
		}
		var keep []string
		if err := tx.Model(&model.PassportRecent{}).Where("user_id = ?", p.UserID).Order("used_at DESC").
			Limit(keepRecents).Pluck("place_id", &keep).Error; err != nil {
			return err
		}
		return tx.Where("user_id = ? AND place_id NOT IN ?", p.UserID, keep).Delete(&model.PassportRecent{}).Error
	})
}

// PassportsOf implements biz.PassportStore.
func (s *Store) PassportsOf(ctx context.Context, userIDs []string) ([]model.Passport, error) {
	var rows []model.Passport
	err := s.db.WithContext(ctx).Where("user_id IN ?", userIDs).Find(&rows).Error
	return rows, err
}

// AnyUnderageBlock implements biz.UnderageStore.
func (s *Store) AnyUnderageBlock(ctx context.Context, hashes []string, now time.Time) (bool, error) {
	var n int64
	err := s.db.WithContext(ctx).Model(&model.UnderageBlock{}).Where("value_hash IN ? AND expires_at > ?", hashes, now).Count(&n).Error
	return n > 0, err
}

// Admin.

func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}

// SearchUsers implements biz.AdminStore.
func (s *Store) SearchUsers(ctx context.Context, q biz.AdminUserQuery) ([]model.User, error) {
	db := s.db.WithContext(ctx).Model(&model.User{}).Where("NOT is_demo")
	if q.Email != "" {
		db = db.Where("email = ?", q.Email)
	}
	if q.IDs != nil {
		db = db.Where("id IN ?", q.IDs)
	}
	if q.FirstNamePrefix != "" {
		prefix := escapeLike(q.FirstNamePrefix) + "%"
		if len(q.OrIDs) > 0 {
			db = db.Where("(first_name ILIKE ? OR id IN ?)", prefix, q.OrIDs)
		} else {
			db = db.Where("first_name ILIKE ?", prefix)
		}
	}
	switch q.Status {
	case "":
	case string(enum.MemberStatusDeleted):
		db = db.Where("(status = ? OR deleted_at IS NOT NULL)", q.Status)
	default:
		db = db.Where("status = ? AND deleted_at IS NULL", q.Status)
	}
	for _, set := range q.In {
		if len(set) == 0 {
			return []model.User{}, nil
		}
		db = db.Where("id IN ?", set)
	}
	for _, set := range q.NotIn {
		if len(set) > 0 {
			db = db.Where("id NOT IN ?", set)
		}
	}
	if q.AfterID != "" {
		db = db.Where("id < ?", q.AfterID)
	}
	var rows []model.User
	err := db.Order("id DESC").Limit(q.Limit).Find(&rows).Error
	return rows, err
}

// UserIDsBySubject implements biz.AdminStore.
func (s *Store) UserIDsBySubject(ctx context.Context, subject string) ([]string, error) {
	var userIDs []string
	err := s.db.WithContext(ctx).Model(&model.Identity{}).Where("provider_user_id = ?", subject).Pluck("user_id", &userIDs).Error
	return userIDs, err
}

// ActiveSessions implements biz.AdminStore.
func (s *Store) ActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error) {
	var rows []model.Session
	err := s.db.WithContext(ctx).Where("user_id = ? AND revoked_at IS NULL AND expires_at > ?", userID, now).
		Order("last_used_at DESC").Find(&rows).Error
	return rows, err
}

// MemberMetrics implements biz.AdminStore.
func (s *Store) MemberMetrics(ctx context.Context, day adminport.MetricDay, snapshots bool) ([]adminport.MetricValue, error) {
	db := s.db.WithContext(ctx)
	var out []adminport.MetricValue
	total := func(m enum.AdminMetric, v int64) {
		out = append(out, adminport.MetricValue{Metric: m, Dimensions: map[string]string{}, Value: float64(v)})
	}
	if snapshots {
		var active struct{ Dau, Wau, Mau int64 }
		err := db.Raw(`SELECT
			count(*) FILTER (WHERE last_active_at >= ?) AS dau,
			count(*) FILTER (WHERE last_active_at >= ?) AS wau,
			count(*) AS mau
			FROM users WHERE NOT is_demo AND last_active_at >= ?`,
			day.Start, day.Start.AddDate(0, 0, -6), day.Start.AddDate(0, 0, -29)).Scan(&active).Error
		if err != nil {
			return nil, err
		}
		total(enum.AdminMetricDau, active.Dau)
		total(enum.AdminMetricWau, active.Wau)
		total(enum.AdminMetricMau, active.Mau)
		var platforms []struct {
			Platform string
			Value    int64
		}
		err = db.Raw(`SELECT s.platform, count(DISTINCT s.user_id) AS value
			FROM sessions s JOIN users u ON u.id = s.user_id
			WHERE NOT u.is_demo AND s.last_used_at >= ? GROUP BY s.platform`, day.Start).Scan(&platforms).Error
		if err != nil {
			return nil, err
		}
		for _, p := range platforms {
			out = append(out, adminport.MetricValue{Metric: enum.AdminMetricDau, Dimensions: map[string]string{"platform": p.Platform}, Value: float64(p.Value)})
		}
	}
	// Sign-ups by the platform of the member's first session; members without one only count in the total.
	var signUps []struct {
		Platform *string
		Value    int64
	}
	err := db.Raw(`SELECT first.platform, count(*) AS value
		FROM users u
		LEFT JOIN LATERAL (SELECT platform FROM sessions WHERE user_id = u.id ORDER BY created_at LIMIT 1) first ON true
		WHERE NOT u.is_demo AND u.created_at >= ? AND u.created_at < ?
		GROUP BY first.platform`, day.Start, day.End).Scan(&signUps).Error
	if err != nil {
		return nil, err
	}
	var sum int64
	for _, r := range signUps {
		sum += r.Value
	}
	total(enum.AdminMetricSignUps, sum)
	for _, r := range signUps {
		if r.Platform != nil {
			out = append(out, adminport.MetricValue{Metric: enum.AdminMetricSignUps, Dimensions: map[string]string{"platform": *r.Platform}, Value: float64(r.Value)})
		}
	}
	var onboarded int64
	err = db.Model(&model.User{}).Where("NOT is_demo AND onboarding_completed_at >= ? AND onboarding_completed_at < ?", day.Start, day.End).
		Count(&onboarded).Error
	if err != nil {
		return nil, err
	}
	total(enum.AdminMetricOnboardingCompletions, onboarded)
	return out, nil
}
