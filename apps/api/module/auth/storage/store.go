// Package storage is the GORM implementation of the auth biz Store.
package storage

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"api/common/ids"
	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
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

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// FindIdentity implements biz.SignInStore.
func (s *Store) FindIdentity(ctx context.Context, provider, subject string) (*model.Identity, *model.Member, error) {
	identity, err := first[model.Identity](s.db.WithContext(ctx).Where("provider = ? AND provider_user_id = ?", provider, subject))
	if err != nil || identity == nil {
		return nil, nil, err
	}
	member, err := s.FindMember(ctx, identity.UserID)
	return identity, member, err
}

// FindMemberByVerifiedEmail implements biz.SignInStore.
func (s *Store) FindMemberByVerifiedEmail(ctx context.Context, email string) (*model.Member, error) {
	identity, err := first[model.Identity](s.db.WithContext(ctx).Where("email = ? AND email_verified", email))
	if err != nil || identity == nil {
		return nil, err
	}
	return s.FindMember(ctx, identity.UserID)
}

// CreateIdentity implements biz.SignInStore.
func (s *Store) CreateIdentity(ctx context.Context, i model.Identity) error {
	return conflict(s.db.WithContext(ctx).Create(&i).Error)
}

// SetMemberName implements biz.SignInStore.
func (s *Store) SetMemberName(ctx context.Context, userID, name string) error {
	return s.db.WithContext(ctx).Model(&model.Member{}).Where("id = ?", userID).
		Updates(map[string]any{"name": name, "updated_at": time.Now().UTC()}).Error
}

// CreateMember implements biz.SignInStore.
func (s *Store) CreateMember(ctx context.Context, m model.Member, i model.Identity, c biz.ConsentRecord) error {
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&m).Error; err != nil {
			return err
		}
		if err := tx.Create(&i).Error; err != nil {
			return err
		}
		return tx.Create(consentRows(c)).Error
	})
	return conflict(err)
}

func consentRows(c biz.ConsentRecord) []model.Consent {
	now := time.Now().UTC()
	row := func(doc enum.ConsentDocument, version string) model.Consent {
		return model.Consent{
			ID: ids.New(), UserID: c.UserID, Document: string(doc), Version: version, AcceptedAt: now, CreatedAt: now,
			IP: optional(c.Meta.IP), UserAgent: optional(c.Meta.UserAgent), Platform: optional(c.Platform), AppVersion: optional(c.AppVersion),
		}
	}
	return []model.Consent{
		row(enum.ConsentDocumentTerms, c.Versions.TermsVersion),
		row(enum.ConsentDocumentPrivacy, c.Versions.PrivacyVersion),
	}
}

// HasConsent implements biz.ConsentStore.
func (s *Store) HasConsent(ctx context.Context, userID, document, version string) (bool, error) {
	var n int64
	err := s.db.WithContext(ctx).Model(&model.Consent{}).
		Where("user_id = ? AND document = ? AND version = ?", userID, document, version).Limit(1).Count(&n).Error
	return n > 0, err
}

// RecordConsent implements biz.ConsentStore.
func (s *Store) RecordConsent(ctx context.Context, c biz.ConsentRecord) error {
	return s.db.WithContext(ctx).Create(consentRows(c)).Error
}

// CreateSession implements biz.SessionStore.
func (s *Store) CreateSession(ctx context.Context, row model.Session, maxSessions int) ([]string, error) {
	var dropped []string
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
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

// FindSessionByRefreshHash implements biz.SessionStore.
func (s *Store) FindSessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error) {
	return first[model.Session](s.db.WithContext(ctx).Where("refresh_token_hash = ? OR previous_refresh_token_hash = ?", hash, hash))
}

// RotateSession implements biz.SessionStore.
func (s *Store) RotateSession(ctx context.Context, id, oldHash, newHash string, expiresAt, now time.Time, meta port.ClientMeta) (bool, error) {
	res := s.db.WithContext(ctx).Model(&model.Session{}).
		Where("id = ? AND refresh_token_hash = ? AND revoked_at IS NULL", id, oldHash).
		Updates(map[string]any{
			"previous_refresh_token_hash": oldHash, "refresh_token_hash": newHash, "expires_at": expiresAt,
			"last_used_at": now, "ip": optional(meta.IP), "user_agent": optional(meta.UserAgent), "updated_at": now,
		})
	return res.RowsAffected == 1, res.Error
}

// FindSession implements biz.SessionStore.
func (s *Store) FindSession(ctx context.Context, id string) (*model.Session, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return first[model.Session](s.db.WithContext(ctx).Where("id = ?", id))
}

// FindLiveSession implements biz.MemberCheckStore.
func (s *Store) FindLiveSession(ctx context.Context, id string, now time.Time) (*model.Session, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return first[model.Session](s.db.WithContext(ctx).Where("id = ? AND revoked_at IS NULL AND expires_at > ?", id, now))
}

// RevokeSession implements biz.SessionStore.
func (s *Store) RevokeSession(ctx context.Context, id string, now time.Time) error {
	return s.db.WithContext(ctx).Model(&model.Session{}).Where("id = ? AND revoked_at IS NULL", id).
		Updates(map[string]any{"revoked_at": now, "updated_at": now}).Error
}

// RevokeOwnSession implements biz.SessionStore.
func (s *Store) RevokeOwnSession(ctx context.Context, userID, id string, now time.Time) (bool, error) {
	if !ids.Valid(id) {
		return false, nil
	}
	res := s.db.WithContext(ctx).Model(&model.Session{}).Where("id = ? AND user_id = ? AND revoked_at IS NULL", id, userID).
		Updates(map[string]any{"revoked_at": now, "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// RevokeAllSessions implements biz.SessionStore.
func (s *Store) RevokeAllSessions(ctx context.Context, userID string, now time.Time) ([]string, error) {
	var live []string
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&model.Session{}).Where("user_id = ? AND revoked_at IS NULL", userID).Pluck("id", &live).Error; err != nil {
			return err
		}
		return tx.Model(&model.Session{}).Where("user_id = ? AND revoked_at IS NULL", userID).
			Updates(map[string]any{"revoked_at": now, "updated_at": now}).Error
	})
	return live, err
}

// ListActiveSessions implements biz.SessionStore.
func (s *Store) ListActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error) {
	var rows []model.Session
	err := s.db.WithContext(ctx).Where("user_id = ? AND revoked_at IS NULL AND expires_at > ?", userID, now).
		Order("last_used_at DESC").Find(&rows).Error
	return rows, err
}

// FindMember implements biz.SessionStore.
func (s *Store) FindMember(ctx context.Context, id string) (*model.Member, error) {
	if !ids.Valid(id) {
		return nil, nil
	}
	return first[model.Member](s.db.WithContext(ctx).Where("id = ?", id))
}

// TouchLastActive implements biz.MemberCheckStore.
func (s *Store) TouchLastActive(ctx context.Context, userID string, now time.Time) error {
	return s.db.WithContext(ctx).Model(&model.Member{}).Where("id = ?", userID).UpdateColumn("last_active_at", now).Error
}

// SetAppleGrant implements biz.AppleGrantStore.
func (s *Store) SetAppleGrant(ctx context.Context, subject, refreshTokenEnc, clientID string) error {
	return s.db.WithContext(ctx).Model(&model.Identity{}).
		Where("provider = ? AND provider_user_id = ?", string(enum.AuthProviderApple), subject).
		Updates(map[string]any{"refresh_token_enc": refreshTokenEnc, "client_id": clientID, "updated_at": time.Now().UTC()}).Error
}
