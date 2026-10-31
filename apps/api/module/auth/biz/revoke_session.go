package biz

import (
	"context"
	"time"

	"api/module/auth/model"
)

// RevokeSessionStore is what ending one of the member's own sessions needs from storage.
type RevokeSessionStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	FindSession(ctx context.Context, id string) (*model.Session, error)
	RevokeOwnSession(ctx context.Context, userID, id string, now time.Time) (bool, error)
}

// RevokeSession ends one of the member's own sessions.
type RevokeSession struct {
	store    RevokeSessionStore
	d        Deps
	sessions sessionIssuer
}

// NewRevokeSession returns the use case.
func NewRevokeSession(store RevokeSessionStore, d Deps) *RevokeSession {
	return &RevokeSession{store: store, d: d, sessions: sessionIssuer{d}}
}

// Run revokes the session and publishes auth.signedOut; false when it is not the member's or
// already ended.
func (u *RevokeSession) Run(ctx context.Context, userID, sessionID string) (bool, error) {
	var revoked bool
	err := u.store.InTx(ctx, func(ctx context.Context) error {
		sess, err := u.store.FindSession(ctx, sessionID)
		if err != nil {
			return err
		}
		revoked, err = u.store.RevokeOwnSession(ctx, userID, sessionID, u.d.Clock.Now())
		if err != nil {
			return err
		}
		u.sessions.forget(ctx, []string{sessionID})
		if revoked && sess != nil && sess.UserID == userID {
			return u.d.Events.Publish(ctx, model.TopicSignedOut, model.SignedOutEvent{UserID: userID, DeviceID: sess.DeviceID, SessionID: sessionID})
		}
		return nil
	})
	return revoked && err == nil, err
}
