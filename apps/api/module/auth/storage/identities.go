package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/auth/model"
)

// FindIdentity implements biz.SignInStore.
func (s *Store) FindIdentity(ctx context.Context, provider, subject string) (*model.Identity, error) {
	return dbtx.First[model.Identity](dbtx.Conn(ctx, s.db).Where("provider = ? AND provider_user_id = ?", provider, subject))
}

// FindIdentityByVerifiedEmail implements biz.SignInStore.
func (s *Store) FindIdentityByVerifiedEmail(ctx context.Context, email string) (*model.Identity, error) {
	return dbtx.First[model.Identity](dbtx.Conn(ctx, s.db).Where("email = ? AND email_verified", email))
}

// CreateIdentity implements biz.SignInStore.
func (s *Store) CreateIdentity(ctx context.Context, i model.Identity) error {
	return conflict(dbtx.Conn(ctx, s.db).Create(&i).Error)
}

// SetAppleGrant implements biz.AppleGrantStore.
func (s *Store) SetAppleGrant(ctx context.Context, subject, refreshTokenEnc, clientID string) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Identity{}).
		Where("provider = ? AND provider_user_id = ?", string(enum.AuthProviderApple), subject).
		Updates(map[string]any{"refresh_token_enc": refreshTokenEnc, "client_id": clientID, "updated_at": time.Now().UTC()}).Error
}
