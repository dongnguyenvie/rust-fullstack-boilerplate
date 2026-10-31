package biz

import (
	"context"
	"time"
)

// RevokeAllSessionsStore is what ending every session needs from storage.
type RevokeAllSessionsStore interface {
	RevokeAllSessions(ctx context.Context, userID string, now time.Time) ([]string, error)
}

// RevokeAllSessions is suspension, ban and deletion ending every session (ACC-38, ACC-39); it
// publishes nothing (sign out everywhere does).
type RevokeAllSessions struct {
	store    RevokeAllSessionsStore
	d        Deps
	sessions sessionIssuer
}

// NewRevokeAllSessions returns the use case.
func NewRevokeAllSessions(store RevokeAllSessionsStore, d Deps) *RevokeAllSessions {
	return &RevokeAllSessions{store: store, d: d, sessions: sessionIssuer{d}}
}

// Run revokes the sessions and drops the cached checks.
func (u *RevokeAllSessions) Run(ctx context.Context, userID string) error {
	revoked, err := u.store.RevokeAllSessions(ctx, userID, u.d.Clock.Now())
	if err != nil {
		return err
	}
	u.sessions.forget(ctx, revoked)
	return nil
}
