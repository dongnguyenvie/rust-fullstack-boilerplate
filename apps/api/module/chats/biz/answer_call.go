package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
)

// AnswerCallStore is what answering needs from storage.
type AnswerCallStore interface {
	CallsStore
	// AnswerCall moves a RINGING call to ONGOING; false when it was no longer ringing.
	AnswerCall(ctx context.Context, id string, at time.Time) (bool, error)
}

// AnswerCall is CHA-111: the callee's join while ringing; the first device to answer wins and a
// call no longer ringing comes back unchanged.
type AnswerCall struct {
	store AnswerCallStore
	calls calls
	d     Deps
}

// NewAnswerCall returns the use case.
func NewAnswerCall(store AnswerCallStore, d Deps) *AnswerCall {
	return &AnswerCall{store: store, calls: newCalls(store, d), d: d}
}

// Run answers the call.
func (u *AnswerCall) Run(ctx context.Context, userID, callID string) (CallView, error) {
	c, err := u.calls.participant(ctx, userID, callID, false)
	if err != nil {
		return CallView{}, err
	}
	if c.Status != enum.CallStatusRinging {
		return callOf(c, userID), nil
	}
	if err := u.calls.assertReachable(ctx, c, userID); err != nil {
		return CallView{}, err
	}
	moved, err := u.store.AnswerCall(ctx, callID, u.d.Clock.Now())
	if err != nil {
		return CallView{}, err
	}
	current, err := u.store.Call(ctx, callID)
	if err != nil {
		return CallView{}, err
	}
	if current == nil {
		return CallView{}, model.ErrNotFound
	}
	if !moved {
		return callOf(*current, userID), nil
	}
	u.calls.scheduleTimeout(ctx, callID, model.CallTimeoutTimeLimit, model.CallMaxDuration)
	u.calls.announce(ctx, []string{c.CallerID, c.CalleeID}, enum.CallEventTypeAccepted, c.ConversationID, current)
	return u.calls.withJoin(ctx, *current, userID)
}
