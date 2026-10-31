package biz

import (
	"context"

	"api/internal/enum"
	"api/module/notifications/model"
)

// OnVerificationDecided is NTF-27: the actor is the member themself.
type OnVerificationDecided struct{ q pushQueue }

// NewOnVerificationDecided returns the listener.
func NewOnVerificationDecided(d Deps) *OnVerificationDecided {
	return &OnVerificationDecided{q: newPushQueue(d)}
}

// Run queues the push.
func (u *OnVerificationDecided) Run(ctx context.Context, e model.VerificationDecidedEvent) error {
	return u.q.enqueue(ctx, model.PushJob{Type: enum.NotificationTypeVerificationDecided, RecipientID: e.UserID, ActorID: e.UserID, VerificationRequestID: e.RequestID},
		"verification-"+e.RequestID, 0)
}
