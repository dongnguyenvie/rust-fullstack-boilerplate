package biz

import (
	"context"

	"api/internal/enum"
)

// DeclineCall is CHA-111: the callee declines a ringing call; any other call comes back
// unchanged.
type DeclineCall struct {
	calls calls
	d     Deps
}

// NewDeclineCall returns the use case.
func NewDeclineCall(store CallsStore, d Deps) *DeclineCall {
	return &DeclineCall{calls: newCalls(store, d), d: d}
}

// Run declines the call.
func (u *DeclineCall) Run(ctx context.Context, userID, callID string) (CallView, error) {
	c, err := u.calls.participant(ctx, userID, callID, false)
	if err != nil {
		return CallView{}, err
	}
	if c.Status != enum.CallStatusRinging {
		return callOf(c, userID), nil
	}
	current, err := u.calls.finish(ctx, c, enum.CallStatusDeclined, nil, u.d.Clock.Now())
	return callOf(current, userID), err
}
