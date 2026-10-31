package biz

import (
	"context"
	"time"

	"api/module/auth/model"
	"api/module/auth/port"
)

// RefreshSessionStore is what the refresh needs from storage.
type RefreshSessionStore interface {
	HasCurrentConsentStore
	// FindSessionByRefreshHash finds the session whose current or previous refresh hash is hash.
	FindSessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error)
	// RotateSession swaps the refresh hash if it is still oldHash and the session is live.
	RotateSession(ctx context.Context, id, oldHash, newHash string, expiresAt, now time.Time, meta port.ClientMeta) (bool, error)
	RevokeSession(ctx context.Context, id string, now time.Time) error
}

// RefreshSession rotates the refresh token; presenting a rotated one revokes the session (ACC-32).
type RefreshSession struct {
	store    RefreshSessionStore
	d        Deps
	sessions sessionIssuer
	consents consents
}

// NewRefreshSession returns the use case.
func NewRefreshSession(store RefreshSessionStore, d Deps) *RefreshSession {
	return &RefreshSession{store: store, d: d, sessions: sessionIssuer{d}, consents: consents{d: d, store: store}}
}

// Run rotates the refresh token of the device.
func (u *RefreshSession) Run(ctx context.Context, refreshToken, deviceID string, meta port.ClientMeta) (port.AuthPayload, error) {
	hash := hashToken(refreshToken)
	sess, err := u.store.FindSessionByRefreshHash(ctx, hash)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if sess == nil {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	now := u.d.Clock.Now()
	if sess.RefreshTokenHash != hash {
		if err := u.store.RevokeSession(ctx, sess.ID, now); err != nil {
			return port.AuthPayload{}, err
		}
		u.sessions.forget(ctx, []string{sess.ID})
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	if sess.RevokedAt != nil || !sess.ExpiresAt.After(now) || sess.DeviceID != deviceID {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	member, err := u.d.Members.Find(ctx, sess.UserID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if member == nil {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	if err := assertSignInAllowed(member, now); err != nil {
		return port.AuthPayload{}, err
	}
	next, err := newRefreshToken()
	if err != nil {
		return port.AuthPayload{}, err
	}
	ok, err := u.store.RotateSession(ctx, sess.ID, hash, hashToken(next), now.Add(u.d.Settings.RefreshTTL), now, meta)
	if err != nil {
		return port.AuthPayload{}, err
	}
	// A concurrent refresh with the same token won the rotation.
	if !ok {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	access, err := u.sessions.signAccess(sess.UserID, sess.ID, now)
	if err != nil {
		return port.AuthPayload{}, err
	}
	has, err := u.consents.has(ctx, member.ID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return port.AuthPayload{
		AccessToken: access.Value, RefreshToken: next, AccessTokenExpiresAt: access.ExpiresAt,
		User: toAuthUser(member), NeedsConsent: !has,
	}, nil
}
