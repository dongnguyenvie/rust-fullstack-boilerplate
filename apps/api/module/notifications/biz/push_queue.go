package biz

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"api/common/clock"
	"api/component/queue"
	"api/internal/enum"
	"api/module/notifications/model"
)

// pushQueue adds push jobs; the id keeps a retried event from adding a second waiting job.
type pushQueue struct {
	jobs  queue.Enqueuer
	clock clock.Clock
}

func newPushQueue(d Deps) pushQueue { return pushQueue{jobs: d.Jobs, clock: d.Clock} }

// enqueue adds the push job under id.
func (q pushQueue) enqueue(ctx context.Context, job model.PushJob, id string, delay time.Duration) error {
	payload, err := json.Marshal(job)
	if err != nil {
		return err
	}
	if delay > 0 {
		_, err = q.jobs.EnqueueIn(ctx, delay, model.JobPush, payload, queue.WithID(id))
	} else {
		_, err = q.jobs.Enqueue(ctx, model.JobPush, payload, queue.WithID(id))
	}
	if err != nil {
		return fmt.Errorf("enqueueing push %s for %s: %w", job.Type, job.RecipientID, err)
	}
	return nil
}

// remind schedules match_expiring to both members 3 h before the expiry, once per expiry time.
func (q pushQueue) remind(ctx context.Context, matchID, low, high string, expiresAt time.Time) error {
	delay := expiresAt.Add(-model.MatchExpiryReminderLead).Sub(q.clock.Now())
	if delay <= 0 {
		return nil
	}
	at := expiresAt.UnixMilli()
	var errs []error
	for _, p := range [][2]string{{low, high}, {high, low}} {
		errs = append(errs, q.enqueue(ctx, model.PushJob{Type: enum.NotificationTypeMatchExpiring, RecipientID: p[0], ActorID: p[1], MatchID: matchID, ExpiresAtMs: at},
			fmt.Sprintf("match-expiring-%s-%s-%d", matchID, p[0], at), delay))
	}
	return errors.Join(errs...)
}
