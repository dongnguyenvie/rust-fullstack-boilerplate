package biz

import (
	"context"
	"time"

	"api/module/auth/model"
)

// MySessionsStore is what the session list needs from storage.
type MySessionsStore interface {
	ListActiveSessions(ctx context.Context, userID string, now time.Time) ([]model.Session, error)
}

// MemberSession is one of the member's live sessions.
type MemberSession struct {
	model.Session
	IsCurrent bool
}

// MySessions lists the live sessions, most recently used first.
type MySessions struct {
	store MySessionsStore
	d     Deps
}

// NewMySessions returns the use case.
func NewMySessions(store MySessionsStore, d Deps) *MySessions { return &MySessions{store: store, d: d} }

// Run lists the member's sessions.
func (u *MySessions) Run(ctx context.Context, userID, currentSessionID string) ([]MemberSession, error) {
	rows, err := u.store.ListActiveSessions(ctx, userID, u.d.Clock.Now())
	if err != nil {
		return nil, err
	}
	out := make([]MemberSession, len(rows))
	for i, r := range rows {
		out[i] = MemberSession{Session: r, IsCurrent: r.ID == currentSessionID}
	}
	return out, nil
}
