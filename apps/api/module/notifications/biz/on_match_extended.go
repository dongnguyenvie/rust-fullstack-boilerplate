package biz

import (
	"context"

	"api/module/notifications/model"
)

// OnMatchExtended is MAT-65: a new reminder for the new expiry; the one queued for the old time
// skips itself.
type OnMatchExtended struct{ q pushQueue }

// NewOnMatchExtended returns the listener.
func NewOnMatchExtended(d Deps) *OnMatchExtended { return &OnMatchExtended{q: newPushQueue(d)} }

// Run queues the reminders of the new expiry.
func (u *OnMatchExtended) Run(ctx context.Context, e model.MatchExtendedEvent) error {
	return u.q.remind(ctx, e.MatchID, e.UserLowID, e.UserHighID, e.ExpiresAt)
}
