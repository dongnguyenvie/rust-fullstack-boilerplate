package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// JoinCall is a fresh provider token, e.g. after the app restarted mid-call: the caller while
// ringing, either member while ongoing.
type JoinCall struct{ calls calls }

// NewJoinCall returns the use case.
func NewJoinCall(store CallsStore, d Deps) *JoinCall { return &JoinCall{calls: newCalls(store, d)} }

// Run returns the call with its join, or NOT_FOUND.
func (u *JoinCall) Run(ctx context.Context, userID, callID string) (CallView, error) {
	c, err := u.calls.participant(ctx, userID, callID, true)
	if err != nil {
		return CallView{}, err
	}
	if c.Status != enum.CallStatusOngoing && (c.Status != enum.CallStatusRinging || c.CallerID != userID) {
		return CallView{}, model.ErrNotFound
	}
	if err := u.calls.assertReachable(ctx, c, userID); err != nil {
		return CallView{}, err
	}
	return u.calls.withJoin(ctx, c, userID)
}
