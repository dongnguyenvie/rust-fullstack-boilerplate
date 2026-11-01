package biz

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"api/common/clock"
	"api/component/queue"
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
