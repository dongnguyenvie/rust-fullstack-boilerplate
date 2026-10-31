package biz

import (
	"context"

	"api/internal/enum"
	"api/module/notifications/model"
)

// OnCall is CHA-116 (the job checks the call still rings when it runs) and CHA-117: one listener
// per topic, kind and prefix tell them apart.
type OnCall struct {
	q      pushQueue
	kind   enum.NotificationType
	prefix string
}

// NewOnCall returns the listener of a call topic: incoming_call "call" or missed_call "missed-call".
func NewOnCall(d Deps, kind enum.NotificationType, prefix string) *OnCall {
	return &OnCall{q: newPushQueue(d), kind: kind, prefix: prefix}
}

// Run queues the push.
func (u *OnCall) Run(ctx context.Context, e model.CallEvent) error {
	return u.q.enqueue(ctx, model.PushJob{Type: u.kind, RecipientID: e.CalleeID, ActorID: e.CallerID, ConversationID: e.ConversationID, CallID: e.CallID},
		u.prefix+"-"+e.CallID, 0)
}
