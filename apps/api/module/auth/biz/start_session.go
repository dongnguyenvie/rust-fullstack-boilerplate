package biz

import (
	"context"

	"api/module/auth/model"
	"api/module/auth/port"
)

// StartSessionStore is what starting a session needs from storage.
type StartSessionStore interface {
	sessionWriter
	HasCurrentConsentStore
}

// StartSession opens a session for a member (the restore of a deleted account, ACC-62).
type StartSession struct {
	store    StartSessionStore
	d        Deps
	sessions sessionIssuer
	consents consents
}

// NewStartSession returns the use case.
func NewStartSession(store StartSessionStore, d Deps) *StartSession {
	return &StartSession{store: store, d: d, sessions: sessionIssuer{d}, consents: consents{d: d, store: store}}
}

// Run opens the session.
func (u *StartSession) Run(ctx context.Context, userID string, device port.DeviceInput, meta port.ClientMeta) (port.AuthPayload, error) {
	member, err := u.d.Members.Find(ctx, userID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if member == nil {
		return port.AuthPayload{}, model.ErrSessionRevoked
	}
	sess, err := u.sessions.create(ctx, u.store, userID, device, meta)
	if err != nil {
		return port.AuthPayload{}, err
	}
	has, err := u.consents.has(ctx, userID)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return port.AuthPayload{
		AccessToken: sess.access.Value, RefreshToken: sess.refreshToken, AccessTokenExpiresAt: sess.access.ExpiresAt,
		User: toAuthUser(member), NeedsConsent: !has,
	}, nil
}
