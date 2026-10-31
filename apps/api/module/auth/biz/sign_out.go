package biz

import (
	"context"
	"time"

	"api/module/auth/model"
)

// SignOutStore is what sign-out needs from storage.
type SignOutStore interface {
	// InTx runs fn in a transaction (a savepoint inside one), so the revocation and its event
	// commit together (ENG-489).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	FindSession(ctx context.Context, id string) (*model.Session, error)
	RevokeSession(ctx context.Context, id string, now time.Time) error
}

// SignOut ends the current device's session.
type SignOut struct {
	store    SignOutStore
	d        Deps
	sessions sessionIssuer
}

// NewSignOut returns the use case.
func NewSignOut(store SignOutStore, d Deps) *SignOut {
	return &SignOut{store: store, d: d, sessions: sessionIssuer{d}}
}

// Run revokes the session and publishes auth.signedOut.
func (u *SignOut) Run(ctx context.Context, sessionID string) error {
	return u.store.InTx(ctx, func(ctx context.Context) error {
		sess, err := u.store.FindSession(ctx, sessionID)
		if err != nil {
			return err
		}
		if err := u.store.RevokeSession(ctx, sessionID, u.d.Clock.Now()); err != nil {
			return err
		}
		u.sessions.forget(ctx, []string{sessionID})
		if sess == nil {
			return nil
		}
		return u.d.Events.Publish(ctx, model.TopicSignedOut, model.SignedOutEvent{UserID: sess.UserID, DeviceID: sess.DeviceID, SessionID: sessionID})
	})
}
