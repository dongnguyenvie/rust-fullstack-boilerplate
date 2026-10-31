package contract

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"api/component/events"
	"api/component/queue"
)

// EnqueuedJob is one job a RecordingQueue took.
type EnqueuedJob struct {
	Name    string
	ID      string
	Payload []byte
}

// RecordingQueue is a queue.Enqueuer that keeps what it is given (deduplicated by id, as a queue
// does while the job waits) and fails every enqueue while Fail is set.
type RecordingQueue struct {
	Fail atomic.Bool

	mu   sync.Mutex
	jobs []EnqueuedJob
	ids  map[string]bool
}

var _ queue.Enqueuer = (*RecordingQueue)(nil)

// Enqueue implements queue.Enqueuer.
func (q *RecordingQueue) Enqueue(ctx context.Context, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	return q.EnqueueIn(ctx, 0, name, payload, opts...)
}

// EnqueueIn implements queue.Enqueuer.
func (q *RecordingQueue) EnqueueIn(ctx context.Context, _ time.Duration, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}
	if q.Fail.Load() {
		return "", errors.New("contract: queue down")
	}
	var o queue.EnqueueOptions
	for _, opt := range opts {
		opt(&o)
	}
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.ids == nil {
		q.ids = map[string]bool{}
	}
	if o.ID != "" && q.ids[o.ID] {
		return o.ID, nil
	}
	q.ids[o.ID] = true
	q.jobs = append(q.jobs, EnqueuedJob{Name: name, ID: o.ID, Payload: append([]byte(nil), payload...)})
	return o.ID, nil
}

// Cancel implements queue.Enqueuer.
func (q *RecordingQueue) Cancel(context.Context, string) error { return nil }

// Jobs are the jobs taken so far whose name is name.
func (q *RecordingQueue) Jobs(name string) []EnqueuedJob {
	q.mu.Lock()
	defer q.mu.Unlock()
	var out []EnqueuedJob
	for _, j := range q.jobs {
		if j.Name == name {
			out = append(out, j)
		}
	}
	return out
}

// DatabaseURL returns DATABASE_URL for a driver test that needs a migrated Postgres, or skips the
// test when it is unset (pnpm --filter api test:http exports the throwaway stack's).
func DatabaseURL(t *testing.T) string {
	t.Helper()
	url := os.Getenv("DATABASE_URL")
	if url == "" || os.Getenv("HF_HTTP_TESTS") != "1" {
		t.Skip("needs the test stack (HF_HTTP_TESTS=1 and DATABASE_URL): Postgres driver contract skipped")
	}
	return url
}

// OpenDatabase opens DatabaseURL with GORM and closes it at the end of the test.
func OpenDatabase(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(postgres.Open(DatabaseURL(t)), &gorm.Config{SkipDefaultTransaction: true, TranslateError: true})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

var topicSeq atomic.Int64

// uniqueTopic is a topic no other run of the suite used, so a shared outbox table does not mix runs.
func uniqueTopic(name string) string {
	return fmt.Sprintf("contract%d%d.%s", os.Getpid(), topicSeq.Add(1), name)
}

// Events runs the events.Outbox suite against a fresh outbox from newOutbox that relays into jobs.
func Events(t *testing.T, newOutbox func(t *testing.T, jobs queue.Enqueuer) events.Outbox) {
	ctx := context.Background()
	relayAll := func(t *testing.T, o events.Outbox) {
		t.Helper()
		for range 1000 {
			n, err := o.RelayOnce(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if n < events.BatchSize {
				return
			}
		}
		t.Fatal("relay never drained")
	}
	type payload struct {
		UserID string `json:"userId"`
	}

	t.Run("relays one job per listening lane, named and identified per ENG-102 / ENG-474", func(t *testing.T) {
		q := &RecordingQueue{}
		o := newOutbox(t, q)
		topic := uniqueTopic("created")
		o.Route("alpha", topic)
		o.Route("beta", topic)
		o.Route("alpha", topic) // kept once
		if err := o.Publish(ctx, topic, payload{UserID: "u1"}); err != nil {
			t.Fatal(err)
		}
		relayAll(t, o)
		for _, lane := range []string{"alpha", "beta"} {
			jobs := q.Jobs(events.JobName(lane, topic))
			if len(jobs) != 1 {
				t.Fatalf("lane %s: %d jobs", lane, len(jobs))
			}
			var e events.Event
			if err := json.Unmarshal(jobs[0].Payload, &e); err != nil {
				t.Fatal(err)
			}
			var p payload
			if err := json.Unmarshal(e.Payload, &p); err != nil || p.UserID != "u1" || e.Topic != topic || e.ID == "" {
				t.Fatalf("event %+v payload %+v err %v", e, p, err)
			}
			if jobs[0].ID != events.JobID(lane, e.ID) {
				t.Fatalf("job id %q", jobs[0].ID)
			}
		}
	})

	t.Run("a relayed event is not relayed again", func(t *testing.T) {
		q := &RecordingQueue{}
		o := newOutbox(t, q)
		topic := uniqueTopic("once")
		o.Route("alpha", topic)
		_ = o.Publish(ctx, topic, payload{UserID: "u1"})
		relayAll(t, o)
		q.mu.Lock()
		q.ids = nil // a finished job's id is free again: a second relay would run it twice
		q.mu.Unlock()
		relayAll(t, o)
		if n := len(q.Jobs(events.JobName("alpha", topic))); n != 1 {
			t.Fatalf("%d jobs", n)
		}
	})

	t.Run("an event nobody listens to is relayed without a job", func(t *testing.T) {
		q := &RecordingQueue{}
		o := newOutbox(t, q)
		topic := uniqueTopic("unheard")
		_ = o.Publish(ctx, topic, payload{})
		relayAll(t, o)
		o.Route("alpha", topic) // a listener added later does not get the old event
		relayAll(t, o)
		if n := len(q.Jobs(events.JobName("alpha", topic))); n != 0 {
			t.Fatalf("%d jobs", n)
		}
	})

	t.Run("an event whose enqueue failed stays and is relayed once the queue answers", func(t *testing.T) {
		q := &RecordingQueue{}
		o := newOutbox(t, q)
		topic := uniqueTopic("retried")
		o.Route("alpha", topic)
		_ = o.Publish(ctx, topic, payload{UserID: "u1"})
		q.Fail.Store(true)
		relayAll(t, o)
		q.Fail.Store(false)
		relayAll(t, o)
		if n := len(q.Jobs(events.JobName("alpha", topic))); n != 1 {
			t.Fatalf("%d jobs", n)
		}
	})

	t.Run("refuses an empty topic and a payload that is not JSON", func(t *testing.T) {
		o := newOutbox(t, &RecordingQueue{})
		if err := o.Publish(ctx, "", payload{}); err == nil {
			t.Fatal("empty topic accepted")
		}
		if err := o.Publish(ctx, uniqueTopic("bad"), make(chan int)); err == nil {
			t.Fatal("a channel payload accepted")
		}
	})

	t.Run("wakes the relay after a publish", func(t *testing.T) {
		o := newOutbox(t, &RecordingQueue{})
		_ = o.Publish(ctx, uniqueTopic("wake"), payload{})
		select {
		case <-o.Woken():
		case <-time.After(time.Second):
			t.Fatal("no wake-up")
		}
	})

	t.Run("the sweep deletes relayed events before the cut and keeps unrelayed ones", func(t *testing.T) {
		q := &RecordingQueue{}
		o := newOutbox(t, q)
		relayed, kept := uniqueTopic("old"), uniqueTopic("pending")
		o.Route("alpha", relayed)
		o.Route("alpha", kept)
		_ = o.Publish(ctx, relayed, payload{})
		relayAll(t, o)
		q.Fail.Store(true)
		_ = o.Publish(ctx, kept, payload{})
		relayAll(t, o)
		if _, err := o.Sweep(ctx, time.Now().Add(time.Hour), events.SweepLimit); err != nil {
			t.Fatal(err)
		}
		q.Fail.Store(false)
		relayAll(t, o)
		if len(q.Jobs(events.JobName("alpha", kept))) != 1 {
			t.Fatal("the sweep deleted an unrelayed event")
		}
	})

	t.Run("Listen decodes the payload, routes the lane and drops what does not decode", func(t *testing.T) {
		reg := &listenRegistry{handlers: map[string]queue.Handler{}}
		topic := uniqueTopic("heard")
		var got []string
		events.Listen(reg, "alpha", topic, func(_ context.Context, p payload) error {
			got = append(got, p.UserID)
			return nil
		})
		h := reg.handlers[events.JobName("alpha", topic)]
		if h == nil || len(reg.routes) != 1 || reg.routes[0] != "alpha "+topic {
			t.Fatalf("handlers %v routes %v", reg.handlers, reg.routes)
		}
		raw, _ := json.Marshal(events.Event{ID: "e1", Topic: topic, Payload: json.RawMessage(`{"userId":"u1"}`)})
		if err := h(ctx, queue.Job{Payload: raw}); err != nil || len(got) != 1 || got[0] != "u1" {
			t.Fatalf("err %v got %v", err, got)
		}
		if err := h(ctx, queue.Job{Payload: []byte("{")}); !queue.IsPermanent(err) {
			t.Fatalf("a broken job is not permanent: %v", err)
		}
	})
}

// listenRegistry is a queue.Registry and events.Router that keeps what Listen gives it.
type listenRegistry struct {
	handlers map[string]queue.Handler
	routes   []string
}

func (r *listenRegistry) Register(name string, h queue.Handler, _ ...queue.HandlerOption) {
	r.handlers[name] = h
}

func (r *listenRegistry) Schedule(string, string, string, []byte) error { return nil }

func (r *listenRegistry) Route(lane, topic string) { r.routes = append(r.routes, lane+" "+topic) }
