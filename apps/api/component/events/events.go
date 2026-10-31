// Package events carries domain events (ENG-91, ENG-474) through a transactional outbox: Publish
// stores the event on the transaction ctx carries (common/dbtx), so it commits or rolls back with
// the change that caused it; the relay, which runs where the queue workers run (ENG-488), turns
// each stored event into one queue job per listener. Delivery is at least once and once per
// deployment, in no promised order, so listeners are idempotent. Realtime fan-out stays on
// component/pubsub (ENG-36). Drivers live in sub-packages (postgres/, memory/ for tests).
package events

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"
	"unicode"

	"api/component/queue"
)

// Event is one stored domain event; it is also the payload of every listener job.
type Event struct {
	ID        string          `json:"id"`
	Topic     string          `json:"topic"`
	Payload   json.RawMessage `json:"payload"`
	CreatedAt time.Time       `json:"createdAt"`
}

// Publisher is what a biz receives (platform.Deps.Events).
type Publisher interface {
	// Publish stores payload (marshalled to JSON) under topic, inside the transaction ctx carries
	// or alone when there is none. A failed insert returns its error, which fails the transaction.
	Publish(ctx context.Context, topic string, payload any) error
}

// Router records which lanes listen to a topic; the queue registry internal/app hands to the
// modules' Jobs implements it, so Listen reaches the relay.
type Router interface {
	Route(lane, topic string)
}

// Outbox is a driver: the publisher, the routes and the relay's storage.
type Outbox interface {
	Publisher
	Router
	// RelayOnce claims one batch of unrelayed events, enqueues each listener's job and marks the
	// events relayed; it returns how many it relayed. An event whose enqueue failed stays.
	RelayOnce(ctx context.Context) (int, error)
	// Sweep deletes at most limit events relayed before before; it returns how many.
	Sweep(ctx context.Context, before time.Time, limit int) (int64, error)
	// Woken receives after a commit that published in this process (the relay's wake-up).
	Woken() <-chan struct{}
}

// Relay and retention settings (no env var: they are not deployment choices).
const (
	// BatchSize is how many events one relay transaction claims.
	BatchSize = 100
	// RelayInterval is how often the relay looks for events published by other processes.
	RelayInterval = time.Second
	// Retention is how long a relayed event is kept.
	Retention = 7 * 24 * time.Hour
	// SweepLimit bounds one sweep run (ENG-486).
	SweepLimit = 10000
	// JobSweep deletes relayed events older than Retention, on the housekeeping lane (ENG-103).
	JobSweep = "housekeeping.events-outbox-sweep"
	// ScheduleSweep is the id of the daily sweep schedule; ⛔ it never changes.
	ScheduleSweep = "housekeeping-events-outbox-sweep"
	// CronSweep runs the sweep daily at 04:40 UTC.
	CronSweep = "40 4 * * *"
)

// ErrNoQueue is returned by a relay that has no queue to enqueue into.
var ErrNoQueue = errors.New("events: no queue to relay into")

// JobName is the listener job of lane for topic: `<lane>.on-<topic-kebab>` (ENG-102), e.g.
// matches + chats.messageSent = matches.on-chats-message-sent.
func JobName(lane, topic string) string {
	var b strings.Builder
	for _, r := range topic {
		switch {
		case r == '.':
			b.WriteByte('-')
		case unicode.IsUpper(r):
			b.WriteByte('-')
			b.WriteRune(unicode.ToLower(r))
		default:
			b.WriteRune(r)
		}
	}
	return lane + ".on-" + b.String()
}

// JobID is the id of lane's job for one event: `<lane>:on:<eventId>` (ENG-474), so a relay that
// runs twice adds no second waiting job.
func JobID(lane, eventID string) string { return lane + ":on:" + eventID }

// Listen registers h as lane's listener of topic: the job JobName(lane, topic) on reg, routed by
// the relay when reg is a Router. h receives the decoded payload and returns an error to retry;
// a payload that does not decode is dropped (queue.Permanent). Call it in the module's Jobs; a
// second listener of one lane on one topic panics at boot (the queue refuses the name twice).
func Listen[T any](reg queue.Registry, lane, topic string, h func(ctx context.Context, payload T) error, opts ...queue.HandlerOption) {
	reg.Register(JobName(lane, topic), func(ctx context.Context, j queue.Job) error {
		var e Event
		if err := json.Unmarshal(j.Payload, &e); err != nil {
			return queue.Permanent(fmt.Errorf("events: %s: %w", topic, err))
		}
		var p T
		if err := json.Unmarshal(e.Payload, &p); err != nil {
			return queue.Permanent(fmt.Errorf("events: %s %s: %w", topic, e.ID, err))
		}
		return h(ctx, p)
	}, opts...)
	if r, ok := reg.(Router); ok {
		r.Route(lane, topic)
	}
}

// Routes is the concurrency-safe topic → lanes table a driver keeps.
type Routes struct {
	mu    sync.RWMutex
	lanes map[string][]string
}

// Route implements Router; a repeated route is kept once.
func (r *Routes) Route(lane, topic string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.lanes == nil {
		r.lanes = make(map[string][]string)
	}
	for _, l := range r.lanes[topic] {
		if l == lane {
			return
		}
	}
	r.lanes[topic] = append(r.lanes[topic], lane)
}

// Lanes are the lanes listening to topic.
func (r *Routes) Lanes(topic string) []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return append([]string(nil), r.lanes[topic]...)
}

// Enqueue adds one job per lane listening to e.Topic (none when nobody listens).
func (r *Routes) Enqueue(ctx context.Context, jobs queue.Enqueuer, e Event) error {
	lanes := r.Lanes(e.Topic)
	if len(lanes) == 0 {
		return nil
	}
	if jobs == nil {
		return ErrNoQueue
	}
	raw, err := json.Marshal(e)
	if err != nil {
		return err
	}
	var errs []error
	for _, lane := range lanes {
		if _, err := jobs.Enqueue(ctx, JobName(lane, e.Topic), raw, queue.WithID(JobID(lane, e.ID))); err != nil {
			errs = append(errs, fmt.Errorf("%s: %w", JobName(lane, e.Topic), err))
		}
	}
	return errors.Join(errs...)
}

// Marshal is the stored form of a payload; it refuses an empty topic.
func Marshal(topic string, payload any) ([]byte, error) {
	if topic == "" {
		return nil, errors.New("events: empty topic")
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("events: %s: %w", topic, err)
	}
	return raw, nil
}

// RegisterSweep binds the retention sweep of o on the housekeeping lane (ENG-103).
func RegisterSweep(reg queue.Registry, o Outbox, now func() time.Time) error {
	reg.Register(JobSweep, func(ctx context.Context, _ queue.Job) error {
		_, err := o.Sweep(ctx, now().Add(-Retention), SweepLimit)
		return err
	})
	return reg.Schedule(ScheduleSweep, CronSweep, JobSweep, nil)
}
