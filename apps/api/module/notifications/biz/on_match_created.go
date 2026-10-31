package biz

import (
	"context"
	"errors"
	"fmt"

	"api/internal/enum"
	"api/module/notifications/model"
)

// OnMatchCreated sends new_match: both members get new_match (the job id keeps it to once each,
// P5.4), and the expiry reminders when the match expires.
type OnMatchCreated struct{ q pushQueue }

// NewOnMatchCreated returns the listener.
func NewOnMatchCreated(d Deps) *OnMatchCreated { return &OnMatchCreated{q: newPushQueue(d)} }

// Run queues the pushes of a new match.
func (u *OnMatchCreated) Run(ctx context.Context, e model.MatchCreatedEvent) error {
	var errs []error
	for _, p := range [][2]string{{e.UserLowID, e.UserHighID}, {e.UserHighID, e.UserLowID}} {
		errs = append(errs, u.q.enqueue(ctx, model.PushJob{Type: enum.NotificationTypeNewMatch, RecipientID: p[0], ActorID: p[1], MatchID: e.MatchID},
			fmt.Sprintf("match-%s-%s", e.MatchID, p[0]), 0))
	}
	if e.ExpiresAt != nil {
		errs = append(errs, u.q.remind(ctx, e.MatchID, e.UserLowID, e.UserHighID, *e.ExpiresAt))
	}
	return errors.Join(errs...)
}
