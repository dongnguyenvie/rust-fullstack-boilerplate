package storage

import (
	"context"
	"errors"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/common/ids"
	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
)

var _ biz.UsersReadsStore = (*Store)(nil)

func identityConflict(err error) error {
	if errors.Is(conflict(err), biz.ErrConflict) {
		return errors.Join(port.ErrIdentityConflict, err)
	}
	return err
}

// UsersListIdentities implements biz.UsersReadsStore.
func (s *Store) UsersListIdentities(ctx context.Context, userID string) ([]model.Identity, error) {
	var rows []model.Identity
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("created_at ASC").Find(&rows).Error
	return rows, err
}

// UsersFindIdentityBySubject implements biz.UsersReadsStore.
func (s *Store) UsersFindIdentityBySubject(ctx context.Context, provider, subject string) (*model.Identity, error) {
	return dbtx.First[model.Identity](dbtx.Conn(ctx, s.db).Where("provider = ? AND provider_user_id = ?", provider, subject))
}

// UsersCreateIdentity implements biz.UsersReadsStore.
func (s *Store) UsersCreateIdentity(ctx context.Context, i model.Identity) error {
	return identityConflict(dbtx.Conn(ctx, s.db).Create(&i).Error)
}

// UsersLockIdentities implements biz.UsersReadsStore: serialises identity changes of one member so
// two unlinks cannot remove the last two.
func (s *Store) UsersLockIdentities(ctx context.Context, userID string) error {
	return dbtx.Conn(ctx, s.db).Exec("SELECT pg_advisory_xact_lock(hashtext(?))", "identities:"+userID).Error
}

// UsersDeleteIdentity implements biz.UsersReadsStore.
func (s *Store) UsersDeleteIdentity(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Delete(&model.Identity{}, "id = ?", id).Error
}

// UsersSetEmailIdentity implements biz.UsersReadsStore.
func (s *Store) UsersSetEmailIdentity(ctx context.Context, userID, email string, now time.Time) (string, error) {
	var previous string
	err := dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtext(?))", "identities:"+userID).Error; err != nil {
			return err
		}
		current, err := dbtx.First[model.Identity](tx.Where("user_id = ? AND provider = ?", userID, string(enum.AuthProviderEmail)))
		if err != nil {
			return err
		}
		if current != nil {
			if current.Email != nil {
				previous = *current.Email
			}
			return tx.Model(&model.Identity{}).Where("id = ?", current.ID).
				Updates(map[string]any{"provider_user_id": email, "email": email, "email_verified": true, "updated_at": now}).Error
		}
		return tx.Create(&model.Identity{
			ID: ids.New(), UserID: userID, Provider: string(enum.AuthProviderEmail), ProviderUserID: email,
			Email: &email, EmailVerified: true, CreatedAt: now, UpdatedAt: now,
		}).Error
	})
	return previous, identityConflict(err)
}

// UsersSetPhoneIdentity implements biz.UsersReadsStore.
func (s *Store) UsersSetPhoneIdentity(ctx context.Context, userID, phone string, now time.Time) (string, error) {
	var previous string
	err := dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtext(?))", "identities:"+userID).Error; err != nil {
			return err
		}
		current, err := dbtx.First[model.Identity](tx.Where("user_id = ? AND provider = ?", userID, string(enum.AuthProviderPhone)))
		if err != nil {
			return err
		}
		if current != nil {
			previous = current.ProviderUserID
			return tx.Model(&model.Identity{}).Where("id = ?", current.ID).
				Updates(map[string]any{"provider_user_id": phone, "updated_at": now}).Error
		}
		return tx.Create(&model.Identity{
			ID: ids.New(), UserID: userID, Provider: string(enum.AuthProviderPhone), ProviderUserID: phone, CreatedAt: now, UpdatedAt: now,
		}).Error
	})
	return previous, identityConflict(err)
}

// UsersEmailTaken implements biz.UsersReadsStore.
func (s *Store) UsersEmailTaken(ctx context.Context, userID, email string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Identity{}).
		Where("user_id <> ? AND ((provider = ? AND provider_user_id = ?) OR email = ?)", userID, string(enum.AuthProviderEmail), email, email).
		Count(&n).Error
	return n > 0, err
}

// UsersPhoneTaken implements biz.UsersReadsStore.
func (s *Store) UsersPhoneTaken(ctx context.Context, userID, phone string) (bool, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Identity{}).
		Where("provider = ? AND provider_user_id = ? AND user_id <> ?", string(enum.AuthProviderPhone), phone, userID).Count(&n).Error
	return n > 0, err
}

// UsersAppleGrantOf implements biz.UsersReadsStore.
func (s *Store) UsersAppleGrantOf(ctx context.Context, userID string) (string, string, bool, error) {
	i, err := dbtx.First[model.Identity](dbtx.Conn(ctx, s.db).
		Where("user_id = ? AND provider = ? AND refresh_token_enc IS NOT NULL AND client_id IS NOT NULL", userID, string(enum.AuthProviderApple)))
	if err != nil || i == nil {
		return "", "", false, err
	}
	return *i.RefreshTokenEnc, *i.ClientID, true, nil
}

// UsersIdentityChangesSince implements biz.UsersReadsStore.
func (s *Store) UsersIdentityChangesSince(ctx context.Context, since time.Time, limit int) ([]port.IdentityStamp, error) {
	var rows []struct {
		UserID    string
		ChangedAt time.Time
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.Identity{}).
		Select("user_id, MAX(updated_at) AS changed_at").Group("user_id").
		Having("MAX(updated_at) > ?", since).Order("changed_at ASC").Limit(limit).Scan(&rows).Error
	out := make([]port.IdentityStamp, len(rows))
	for i, r := range rows {
		out[i] = port.IdentityStamp{UserID: r.UserID, ChangedAt: r.ChangedAt}
	}
	return out, err
}

// UsersUserIDsBySubject implements biz.UsersReadsStore.
func (s *Store) UsersUserIDsBySubject(ctx context.Context, subject string) ([]string, error) {
	var userIDs []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Identity{}).Where("provider_user_id = ?", subject).Pluck("user_id", &userIDs).Error
	return userIDs, err
}

// UsersActiveSessions implements biz.UsersReadsStore.
func (s *Store) UsersActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error) {
	var rows []model.Session
	err := dbtx.Conn(ctx, s.db).Where("user_id = ? AND revoked_at IS NULL AND expires_at > ?", userID, now).
		Order("last_used_at DESC").Find(&rows).Error
	return rows, err
}

// UsersConsents implements biz.UsersReadsStore.
func (s *Store) UsersConsents(ctx context.Context, userID string) ([]model.Consent, error) {
	var rows []model.Consent
	err := dbtx.Conn(ctx, s.db).Where("user_id = ?", userID).Order("accepted_at ASC").Find(&rows).Error
	return rows, err
}

// UsersPurgeMember implements biz.UsersReadsStore.
func (s *Store) UsersPurgeMember(ctx context.Context, userID string) error {
	db := dbtx.Conn(ctx, s.db)
	for _, table := range []string{"sessions", "identities", "consents"} {
		if err := db.Exec("DELETE FROM "+table+" WHERE user_id = ?", userID).Error; err != nil {
			return err
		}
	}
	return nil
}

// UsersActiveUsersByPlatform implements biz.UsersReadsStore.
func (s *Store) UsersActiveUsersByPlatform(ctx context.Context, since time.Time, exclude []string) ([]port.PlatformUsers, error) {
	q := dbtx.Conn(ctx, s.db).Model(&model.Session{}).
		Select("platform, count(DISTINCT user_id) AS users").Where("last_used_at >= ?", since)
	if len(exclude) > 0 {
		q = q.Where("user_id NOT IN ?", exclude)
	}
	var out []port.PlatformUsers
	err := q.Group("platform").Scan(&out).Error
	return out, err
}

// UsersFirstPlatforms implements biz.UsersReadsStore.
func (s *Store) UsersFirstPlatforms(ctx context.Context, userIDs []string) (map[string]string, error) {
	out := map[string]string{}
	if len(userIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		UserID   string
		Platform string
	}
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT DISTINCT ON (user_id) user_id, platform
		FROM sessions WHERE user_id IN ? ORDER BY user_id, created_at ASC`, userIDs).Scan(&rows).Error
	for _, r := range rows {
		out[r.UserID] = r.Platform
	}
	return out, err
}
