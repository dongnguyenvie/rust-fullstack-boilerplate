package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/internal/enum"
	"api/module/admin/model"
)

// RefreshStore is what the refresh needs from storage.
type RefreshStore interface {
	accountReader
	// SessionByRefreshHash finds the session whose current or previous refresh hash matches.
	SessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error)
	// RotateSession swaps oldHash for newHash while the session is unrevoked; false if it moved.
	RotateSession(ctx context.Context, id, oldHash, newHash string, at time.Time, ip, ua string) (bool, error)
	RevokeSession(ctx context.Context, id string, at time.Time) error
}

// Refresh rotates the refresh token. The session end stays where it was (ACC-84); a reused
// (previous) token revokes the session.
type Refresh struct {
	store RefreshStore
	d     Deps
}

// NewRefresh returns the use case.
func NewRefresh(store RefreshStore, d Deps) *Refresh { return &Refresh{store: store, d: d} }

// Run swaps the refresh token for a new one and issues a new access token.
func (u *Refresh) Run(ctx context.Context, refreshToken string) (Session, error) {
	hash := refreshHash(refreshToken)
	sess, err := u.store.SessionByRefreshHash(ctx, hash)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	if sess == nil {
		return Session{}, model.ErrSessionRevoked
	}
	now := u.d.Clock.Now()
	if sess.RefreshTokenHash != hash {
		_ = u.store.RevokeSession(ctx, sess.ID, now)
		return Session{}, model.ErrSessionRevoked
	}
	admin, err := u.store.AccountByID(ctx, sess.AdminID)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	if sess.RevokedAt != nil || !sess.ExpiresAt.After(now) || admin == nil || admin.Status != string(enum.AdminStatusActive) {
		return Session{}, model.ErrSessionRevoked
	}
	next, err := randomToken()
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	ip, ua := clientOf(ctx)
	rotated, err := u.store.RotateSession(ctx, sess.ID, hash, refreshHash(next), now, ip, ua)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	if !rotated {
		return Session{}, model.ErrSessionRevoked
	}
	access, err := signAccess(u.d, admin.ID, sess.ID)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	return Session{
		AccessToken: access.Value, AccessTokenExpiresAt: access.ExpiresAt,
		RefreshToken: next, RefreshTokenExpiresAt: sess.ExpiresAt, Admin: meOf(admin),
	}, nil
}
