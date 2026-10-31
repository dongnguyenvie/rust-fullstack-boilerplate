// Package memory is the in-process events driver of the unit tests: it keeps what was published
// in a slice, so a test asserts publications synchronously without Postgres, and relays into any
// queue.Enqueuer like the outbox does. It does not join a database transaction: an event published
// inside one that rolls back stays recorded.
package memory

import (
	"context"
	"encoding/json"
	"errors"
	"sync"
	"time"

	"api/common/ids"
	"api/component/events"
	"api/component/queue"
)

type stored struct {
	event     events.Event
	relayedAt *time.Time
}

// Outbox is the in-memory events.Outbox.
type Outbox struct {
	events.Routes
	jobs queue.Enqueuer
	wake chan struct{}

	mu   sync.Mutex
	rows []stored
}

var _ events.Outbox = (*Outbox)(nil)

// New returns an empty outbox; its relay enqueues into jobs (nil when a test only reads Published).
func New(jobs queue.Enqueuer) *Outbox {
	return &Outbox{jobs: jobs, wake: make(chan struct{}, 1)}
}

// Publish implements events.Publisher.
func (o *Outbox) Publish(ctx context.Context, topic string, payload any) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	raw, err := events.Marshal(topic, payload)
	if err != nil {
		return err
	}
	o.mu.Lock()
	o.rows = append(o.rows, stored{event: events.Event{ID: ids.New(), Topic: topic, Payload: raw, CreatedAt: time.Now().UTC()}})
	o.mu.Unlock()
	select {
	case o.wake <- struct{}{}:
	default:
	}
	return nil
}

// Published are the events of topic in publish order (every topic when topic is empty).
func (o *Outbox) Published(topic string) []events.Event {
	o.mu.Lock()
	defer o.mu.Unlock()
	var out []events.Event
	for _, r := range o.rows {
		if topic == "" || r.event.Topic == topic {
			e := r.event
			e.Payload = append(json.RawMessage(nil), e.Payload...)
			out = append(out, e)
		}
	}
	return out
}

// Woken implements events.Outbox.
func (o *Outbox) Woken() <-chan struct{} { return o.wake }

// RelayOnce implements events.Outbox.
func (o *Outbox) RelayOnce(ctx context.Context) (int, error) {
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	o.mu.Lock()
	defer o.mu.Unlock()
	relayed := 0
	for i := range o.rows {
		if relayed == events.BatchSize {
			break
		}
		r := &o.rows[i]
		if r.relayedAt != nil {
			continue
		}
		if err := o.Enqueue(ctx, o.jobs, r.event); err != nil {
			if errors.Is(err, queue.ErrClosed) {
				return relayed, err
			}
			continue
		}
		now := time.Now().UTC()
		r.relayedAt = &now
		relayed++
	}
	return relayed, nil
}

// Sweep implements events.Outbox.
func (o *Outbox) Sweep(ctx context.Context, before time.Time, limit int) (int64, error) {
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	o.mu.Lock()
	defer o.mu.Unlock()
	kept := o.rows[:0]
	var n int64
	for _, r := range o.rows {
		if r.relayedAt != nil && r.relayedAt.Before(before) && n < int64(limit) {
			n++
			continue
		}
		kept = append(kept, r)
	}
	o.rows = kept
	return n, nil
}
