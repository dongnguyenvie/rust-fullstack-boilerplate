package biz

import (
	"context"
	"time"

	"api/internal/enum"
)

// KeepCallAliveStore is what a keep-alive needs from storage.
type KeepCallAliveStore interface {
	CallsStore
	// TouchCall sets last_alive_at of an ONGOING call; false when it is not ongoing.
	TouchCall(ctx context.Context, id string, at time.Time) (bool, error)
}

// KeepCallAlive is CHA-113: every 20 s while ongoing; an unreachable pair (CHA-115) ends the
// call.
type KeepCallAlive struct {
	store KeepCallAliveStore
	calls calls
	d     Deps
}

// NewKeepCallAlive returns the use case.
func NewKeepCallAlive(store KeepCallAliveStore, d Deps) *KeepCallAlive {
	return &KeepCallAlive{store: store, calls: newCalls(store, d), d: d}
}

// Run records the keep-alive; false once the call is final.
func (u *KeepCallAlive) Run(ctx context.Context, userID, callID string) (bool, error) {
	c, err := u.calls.participant(ctx, userID, callID, true)
	if err != nil {
		return false, err
	}
	if c.Status != enum.CallStatusOngoing {
		return false, nil
	}
	if !u.calls.reader.canAccess(ctx, userID, c.ConversationID) {
		_, err := u.calls.finish(ctx, c, enum.CallStatusEnded, ptr(enum.CallEndReasonUnavailable), u.d.Clock.Now())
		return false, err
	}
	return u.store.TouchCall(ctx, callID, u.d.Clock.Now())
}
