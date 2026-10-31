package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// CallRingingStore is what the ringing read needs from storage.
type CallRingingStore interface {
	Call(ctx context.Context, id string) (*model.CallSession, error)
}

// CallRinging is the quiet rule of an incoming-call push (NTF-1, the port): whether a call is
// still ringing.
type CallRinging struct{ store CallRingingStore }

// NewCallRinging returns the read.
func NewCallRinging(store CallRingingStore, _ Deps) *CallRinging { return &CallRinging{store: store} }

// Run reports a RINGING call.
func (u *CallRinging) Run(ctx context.Context, callID string) (bool, error) {
	c, err := u.store.Call(ctx, callID)
	return c != nil && c.Status == enum.CallStatusRinging, err
}
