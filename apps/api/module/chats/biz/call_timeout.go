package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// CallTimeout is the chats.call-timeout job (CHA-110, CHA-113): a call still ringing after 30 s
// is MISSED, one still ongoing after 2 h ends (TIME_LIMIT). It is idempotent: a call that moved
// on is left alone.
type CallTimeout struct{ calls calls }

// NewCallTimeout returns the job's use case.
func NewCallTimeout(store CallsStore, d Deps) *CallTimeout {
	return &CallTimeout{calls: newCalls(store, d)}
}

// Run settles the call of the payload.
func (u *CallTimeout) Run(ctx context.Context, p model.CallTimeoutJob) error {
	c, err := u.calls.store.Call(ctx, p.CallID)
	if err != nil || c == nil {
		return err
	}
	now := u.calls.d.Clock.Now()
	switch {
	case p.Kind == model.CallTimeoutRing && c.Status == enum.CallStatusRinging:
		_, err = u.calls.finish(ctx, *c, enum.CallStatusMissed, nil, now)
	case p.Kind == model.CallTimeoutTimeLimit && c.Status == enum.CallStatusOngoing:
		_, err = u.calls.finish(ctx, *c, enum.CallStatusEnded, ptr(enum.CallEndReasonTimeLimit), now)
	}
	return err
}
