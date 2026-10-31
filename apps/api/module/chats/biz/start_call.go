package biz

import (
	"context"
	"errors"

	"api/common/ids"
	"api/internal/enum"
	"api/module/chats/model"
)

// ErrCallBusy is returned by the store when a member of a new call already has an active one.
var ErrCallBusy = errors.New("chats: call busy")

// StartCallStore is what starting a call needs from storage.
type StartCallStore interface {
	CallsStore
	// CreateCall inserts c after locking both members (in id order) and checking that neither has
	// an active call; ErrCallBusy otherwise.
	CreateCall(ctx context.Context, c model.CallSession) error
}

// StartCall is CHA-109: rings the other member (both switches on, neither in a call, rate
// limited) and returns the caller's join; chats.callRinging commits with the call (CHA-116).
type StartCall struct {
	store StartCallStore
	calls calls
	d     Deps
}

// NewStartCall returns the use case.
func NewStartCall(store StartCallStore, d Deps) *StartCall {
	return &StartCall{store: store, calls: newCalls(store, d), d: d}
}

// Run starts the call in the conversation.
func (u *StartCall) Run(ctx context.Context, userID, conversationID string) (CallView, error) {
	a, err := u.calls.reader.access(ctx, userID, conversationID)
	if err != nil {
		return CallView{}, err
	}
	if !a.Me.VideoCallsEnabled || !a.Other.VideoCallsEnabled {
		return CallView{}, model.ErrCallsLocked
	}
	calleeID := a.Other.UserID
	if err := u.calls.sweep(ctx, []string{userID, calleeID}); err != nil {
		return CallView{}, err
	}
	if err := consumeCallStart(ctx, u.d, userID, conversationID); err != nil {
		return CallView{}, err
	}
	now := u.d.Clock.Now()
	id := ids.New()
	c := model.CallSession{
		ID: id, ConversationID: conversationID, CallerID: userID, CalleeID: calleeID, Status: enum.CallStatusRinging,
		Provider: u.d.Video.Name(), Room: model.RoomName(id), CreatedAt: now, UpdatedAt: now,
	}
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.CreateCall(ctx, c); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicCallRinging, model.CallEvent{CallID: id, ConversationID: conversationID, CallerID: userID, CalleeID: calleeID})
	})
	if err != nil {
		if errors.Is(err, ErrCallBusy) {
			return CallView{}, model.ErrCallBusy
		}
		return CallView{}, err
	}
	u.d.Video.CreateRoom(ctx, c.Room)
	u.calls.scheduleTimeout(ctx, id, model.CallTimeoutRing, model.CallRing)
	u.calls.announce(ctx, []string{userID, calleeID}, enum.CallEventTypeRinging, conversationID, &c)
	return u.calls.withJoin(ctx, c, userID)
}
