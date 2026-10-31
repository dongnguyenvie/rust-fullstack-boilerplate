package biz

import (
	"context"

	"api/internal/enum"
)

// EndCall is CHA-112: cancel (the caller while ringing), decline (the callee while ringing) or
// hang up (either while ongoing).
type EndCall struct {
	calls calls
	d     Deps
}

// NewEndCall returns the use case.
func NewEndCall(store CallsStore, d Deps) *EndCall {
	return &EndCall{calls: newCalls(store, d), d: d}
}

// Run ends the call; a final call comes back unchanged.
func (u *EndCall) Run(ctx context.Context, userID, callID string) (CallView, error) {
	c, err := u.calls.participant(ctx, userID, callID, true)
	if err != nil {
		return CallView{}, err
	}
	switch c.Status {
	case enum.CallStatusRinging:
		status := enum.CallStatusDeclined
		if c.CallerID == userID {
			status = enum.CallStatusCancelled
		}
		c, err = u.calls.finish(ctx, c, status, nil, u.d.Clock.Now())
	case enum.CallStatusOngoing:
		c, err = u.calls.finish(ctx, c, enum.CallStatusEnded, nil, u.d.Clock.Now())
	}
	return callOf(c, userID), err
}
