package redis_test

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/component/queue"
	"api/component/queue/redis"
	"api/internal/testutil/contract"
)

// process is one worker process of a cluster: its own queue on the shared Redis and prefix.
func process(t *testing.T, url, prefix string) *redis.Queue {
	t.Helper()
	q, err := redis.New(t.Context(), slog.New(slog.NewTextHandler(io.Discard, nil)), redis.Options{
		URL: url, KeyPrefix: prefix, Concurrency: 4, ShutdownTimeout: 3 * time.Second, PollInterval: 50 * time.Millisecond,
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = q.Close(ctx)
	})
	return q
}

type runs struct {
	mu  sync.Mutex
	ids map[string]int
	by  map[string]int // process -> runs
}

func (r *runs) handler(proc string) queue.Handler {
	return func(_ context.Context, j queue.Job) error {
		r.mu.Lock()
		defer r.mu.Unlock()
		r.ids[j.ID]++
		r.by[proc]++
		return nil
	}
}

func (r *runs) snapshot() (map[string]int, map[string]int) {
	r.mu.Lock()
	defer r.mu.Unlock()
	ids, by := map[string]int{}, map[string]int{}
	for k, v := range r.ids {
		ids[k] = v
	}
	for k, v := range r.by {
		by[k] = v
	}
	return ids, by
}

// ENG-488: a job enqueued once runs once, whichever of two worker processes takes it.
func TestJobRunsOnceAcrossProcesses(t *testing.T) {
	url, prefix := contract.RedisURL(t), contract.RedisPrefix()
	r := &runs{ids: map[string]int{}, by: map[string]int{}}
	var qs []*redis.Queue
	for _, name := range []string{"a", "b"} {
		q := process(t, url, prefix)
		q.Register("cluster.job", r.handler(name))
		qs = append(qs, q)
	}
	for _, q := range qs {
		if err := q.Start(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	const n = 200
	for i := range n {
		if _, err := qs[i%2].Enqueue(t.Context(), "cluster.job", []byte("{}"), queue.WithID(fmt.Sprintf("job-%d", i))); err != nil {
			t.Fatal(err)
		}
	}
	deadline := time.Now().Add(20 * time.Second)
	for {
		ids, by := r.snapshot()
		if len(ids) == n {
			time.Sleep(500 * time.Millisecond)
			ids, by = r.snapshot()
			for id, c := range ids {
				if c != 1 {
					t.Fatalf("%s ran %d times", id, c)
				}
			}
			t.Logf("runs per process: %v", by)
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("%d of %d jobs ran (%v)", len(ids), n, by)
		}
		time.Sleep(50 * time.Millisecond)
	}
}

// D4, ENG-103: every worker process keeps the cron, and each tick is claimed once across them. The
// driver's cron has minute resolution, so the test waits for the next minute (at most ~62 s).
func TestScheduleTickRunsOnceAcrossProcesses(t *testing.T) {
	if testing.Short() {
		t.Skip("waits for a minute boundary")
	}
	url, prefix := contract.RedisURL(t), contract.RedisPrefix()
	r := &runs{ids: map[string]int{}, by: map[string]int{}}
	var qs []*redis.Queue
	for _, name := range []string{"a", "b", "c"} {
		q := process(t, url, prefix)
		q.Register("cluster.tick", r.handler(name))
		if err := q.Schedule("cluster-every-minute", "* * * * *", "cluster.tick", []byte("{}")); err != nil {
			t.Fatal(err)
		}
		qs = append(qs, q)
	}
	for _, q := range qs {
		if err := q.Start(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	next := time.Now().Truncate(time.Minute).Add(time.Minute)
	time.Sleep(time.Until(next) + 4*time.Second)
	ids, by := r.snapshot()
	if len(ids) != 1 {
		t.Fatalf("%d tick jobs for one minute boundary: %v (runs per process %v)", len(ids), ids, by)
	}
	for id, c := range ids {
		if c != 1 {
			t.Fatalf("tick %s ran %d times (%v)", id, c, by)
		}
		want := fmt.Sprintf("schedule:cluster-every-minute:%d", next.Unix())
		if id != want {
			t.Fatalf("tick job id %q, want %q (D4)", id, want)
		}
	}
	t.Logf("one tick, runs per process: %v", by)
}
