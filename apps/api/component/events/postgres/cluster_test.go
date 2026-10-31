package postgres_test

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/component/events"
	"api/component/events/postgres"
	"api/component/queue"
	queueredis "api/component/queue/redis"
	"api/internal/testutil/contract"
)

// routed is the routing queue internal/app builds: the listener's job is registered on the queue
// and its lane routed in the outbox.
type routed struct {
	queue.Queue
	outbox events.Outbox
}

func (r routed) Route(lane, topic string) { r.outbox.Route(lane, topic) }

// D5, ENG-474: two worker processes each run a relay over one outbox and a queue on one Redis;
// every event reaches each listening lane once, whichever relay claims it (FOR UPDATE SKIP LOCKED)
// and whichever worker runs the job.
func TestListenerRunsOncePerEventAcrossProcesses(t *testing.T) {
	db := contract.OpenDatabase(t)
	url, prefix := contract.RedisURL(t), contract.RedisPrefix()
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	topic := fmt.Sprintf("clustertest.happened%d", time.Now().UnixNano())

	var mu sync.Mutex
	seen := map[string]map[string]int{"alpha": {}, "beta": {}} // lane -> event key -> runs
	listen := func(lane string) func(context.Context, map[string]string) error {
		return func(_ context.Context, p map[string]string) error {
			mu.Lock()
			defer mu.Unlock()
			seen[lane][p["key"]]++
			return nil
		}
	}
	var outboxes []events.Outbox
	var relays []*events.Relay
	for range 2 {
		q, err := queueredis.New(t.Context(), log, queueredis.Options{URL: url, KeyPrefix: prefix, Concurrency: 4, ShutdownTimeout: 3 * time.Second, PollInterval: 50 * time.Millisecond})
		if err != nil {
			t.Fatal(err)
		}
		o := postgres.New(db, q, log)
		r := routed{Queue: q, outbox: o}
		events.Listen(r, "alpha", topic, listen("alpha"))
		events.Listen(r, "beta", topic, listen("beta"))
		if err := q.Start(t.Context()); err != nil {
			t.Fatal(err)
		}
		relay := events.NewRelay(o, log, 100*time.Millisecond)
		if err := relay.Start(t.Context()); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			_ = q.Close(ctx)
			_ = relay.Close(ctx)
		})
		outboxes, relays = append(outboxes, o), append(relays, relay)
	}
	const n = 150
	for i := range n {
		if err := outboxes[i%2].Publish(t.Context(), topic, map[string]string{"key": fmt.Sprint(i)}); err != nil {
			t.Fatal(err)
		}
	}
	deadline := time.Now().Add(30 * time.Second)
	for {
		mu.Lock()
		a, b := len(seen["alpha"]), len(seen["beta"])
		mu.Unlock()
		if a == n && b == n {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("after 30 s: alpha %d, beta %d of %d events", a, b, n)
		}
		time.Sleep(100 * time.Millisecond)
	}
	time.Sleep(time.Second) // a duplicate would land now
	mu.Lock()
	defer mu.Unlock()
	for lane, keys := range seen {
		for k, c := range keys {
			if c != 1 {
				t.Fatalf("lane %s ran event %s %d times", lane, k, c)
			}
		}
	}
	_ = relays
}
