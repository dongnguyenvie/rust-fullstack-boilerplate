package biz

import (
	"context"
	"time"

	"api/module/auth/model"
)

// SignOutEverywhereStore is what signing out of every device needs from storage.
type SignOutEverywhereStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	RevokeAllSessions(ctx context.Context, userID string, now time.Time) ([]string, error)
}

// SignOutEverywhere ends every session of the member.
type SignOutEverywhere struct {
	store    SignOutEverywhereStore
	d        Deps
	sessions sessionIssuer
}

// NewSignOutEverywhere returns the use case.
func NewSignOutEverywhere(store SignOutEverywhereStore, d Deps) *SignOutEverywhere {
	return &SignOutEverywhere{store: store, d: d, sessions: sessionIssuer{d}}
}

// Run revokes the sessions and publishes auth.signedOutEverywhere.
func (u *SignOutEverywhere) Run(ctx context.Context, userID string) error {
	return u.store.InTx(ctx, func(ctx context.Context) error {
		revoked, err := u.store.RevokeAllSessions(ctx, userID, u.d.Clock.Now())
		if err != nil {
			return err
		}
		u.sessions.forget(ctx, revoked)
		return u.d.Events.Publish(ctx, model.TopicSignedOutEverywhere, model.SignedOutEverywhereEvent{UserID: userID})
	})
}
