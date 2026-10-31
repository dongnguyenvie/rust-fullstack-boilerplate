package contract

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"

	"api/component/queue"
)

// Queue runs the queue.Queue suite against a fresh queue from newQueue (not started), for a driver
// whose delays are exact to the millisecond.
func Queue(t *testing.T, newQueue func(t *testing.T) queue.Queue) {
	QueueWithResolution(t, newQueue, 0)
}

// QueueWithResolution runs the suite for a driver that keeps delays to res (asynq: a second): a
// delayed job or a retry may run up to res early or late. Delays and waits grow by res so the
// checks keep their meaning (a delay holds the job back, backoff doubles).
func QueueWithResolution(t *testing.T, newQueue func(t *testing.T) queue.Queue, res time.Duration) {
	ctx := context.Background()
	// patience bounds every wait for a job: retries of the backoff check take about 6 res.
	patience := 3*time.Second + 8*res
	start := func(t *testing.T) queue.Queue {
		q := newQueue(t)
		t.Cleanup(func() {
			c, cancel := context.WithTimeout(ctx, 2*time.Second)
			defer cancel()
			_ = q.Close(c)
		})
		return q
	}
	wait := func(t *testing.T, ch <-chan queue.Job) queue.Job {
		t.Helper()
		select {
		case j := <-ch:
			return j
		case <-time.After(patience):
			t.Fatal("timed out waiting for the job")
			return queue.Job{}
		}
	}

	t.Run("runs an enqueued job with its payload", func(t *testing.T) {
		q := start(t)
		got := make(chan queue.Job, 1)
		q.Register("a", func(_ context.Context, j queue.Job) error { got <- j; return nil })
		_ = q.Start(ctx)
		id, err := q.Enqueue(ctx, "a", []byte("p"))
		if err != nil || id == "" {
			t.Fatalf("enqueue: %q %v", id, err)
		}
		j := wait(t, got)
		if j.ID != id || j.Name != "a" || string(j.Payload) != "p" || j.Attempt != 1 {
			t.Fatalf("bad job %+v", j)
		}
	})
	t.Run("jobs enqueued before Start run after it", func(t *testing.T) {
		q := start(t)
		got := make(chan queue.Job, 1)
		q.Register("a", func(_ context.Context, j queue.Job) error { got <- j; return nil })
		_, _ = q.Enqueue(ctx, "a", nil)
		_ = q.Start(ctx)
		wait(t, got)
	})
	t.Run("delay", func(t *testing.T) {
		q := start(t)
		got := make(chan time.Time, 1)
		q.Register("a", func(context.Context, queue.Job) error { got <- time.Now(); return nil })
		_ = q.Start(ctx)
		at := time.Now()
		_, _ = q.EnqueueIn(ctx, 120*time.Millisecond+res, "a", nil)
		select {
		case ran := <-got:
			if ran.Sub(at) < 100*time.Millisecond {
				t.Fatalf("ran too early: %s", ran.Sub(at))
			}
		case <-time.After(patience):
			t.Fatal("delayed job never ran")
		}
	})
	t.Run("cancel a delayed job", func(t *testing.T) {
		q := start(t)
		var n atomic.Int32
		q.Register("a", func(context.Context, queue.Job) error { n.Add(1); return nil })
		_ = q.Start(ctx)
		id, _ := q.EnqueueIn(ctx, 80*time.Millisecond+res, "a", nil)
		_ = q.Cancel(ctx, id)
		_ = q.Cancel(ctx, "unknown")
		time.Sleep(200*time.Millisecond + 2*res)
		if n.Load() != 0 {
			t.Fatal("cancelled job ran")
		}
	})
	t.Run("same id dedupes while waiting", func(t *testing.T) {
		q := start(t)
		var n atomic.Int32
		q.Register("a", func(context.Context, queue.Job) error { n.Add(1); return nil })
		_ = q.Start(ctx)
		_, _ = q.EnqueueIn(ctx, 80*time.Millisecond+res, "a", nil, queue.WithID("same"))
		_, _ = q.EnqueueIn(ctx, 80*time.Millisecond+res, "a", nil, queue.WithID("same"))
		time.Sleep(250*time.Millisecond + 3*res)
		if n.Load() != 1 {
			t.Fatalf("ran %d times", n.Load())
		}
	})
	t.Run("a finished id can be enqueued again", func(t *testing.T) {
		q := start(t)
		var n atomic.Int32
		got := make(chan queue.Job, 2)
		q.Register("a", func(_ context.Context, j queue.Job) error {
			if n.Add(1) == 1 {
				got <- j
				return queue.Permanent(errors.New("dead"))
			}
			got <- j
			return nil
		})
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil, queue.WithID("reuse"))
		wait(t, got)
		time.Sleep(100*time.Millisecond + res) // the dead job settles
		if _, err := q.Enqueue(ctx, "a", nil, queue.WithID("reuse")); err != nil {
			t.Fatalf("enqueue over a dead job: %v", err)
		}
		wait(t, got)
		time.Sleep(100*time.Millisecond + res) // the finished job settles
		if _, err := q.Enqueue(ctx, "a", nil, queue.WithID("reuse")); err != nil {
			t.Fatalf("enqueue over a finished job: %v", err)
		}
		wait(t, got)
	})
	t.Run("retry with backoff until it succeeds", func(t *testing.T) {
		q := start(t)
		backoff := 60*time.Millisecond + 2*res
		var times []time.Time
		done := make(chan struct{})
		q.Register("a", func(_ context.Context, j queue.Job) error {
			times = append(times, time.Now())
			if j.Attempt != len(times) {
				t.Errorf("attempt %d on run %d", j.Attempt, len(times))
			}
			if len(times) < 3 {
				return errors.New("boom")
			}
			close(done)
			return nil
		}, queue.WithAttempts(3), queue.WithBackoff(backoff))
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		select {
		case <-done:
		case <-time.After(patience):
			t.Fatal("never succeeded")
		}
		if d := times[1].Sub(times[0]); d < backoff-res-10*time.Millisecond {
			t.Fatalf("first retry after %s, want >= %s", d, backoff)
		}
		if d := times[2].Sub(times[1]); d < 2*backoff-res-10*time.Millisecond {
			t.Fatalf("second retry after %s, backoff must double (>= %s)", d, 2*backoff)
		}
	})
	t.Run("stops after max attempts", func(t *testing.T) {
		q := start(t)
		var n atomic.Int32
		q.Register("a", func(context.Context, queue.Job) error { n.Add(1); return errors.New("boom") },
			queue.WithAttempts(2), queue.WithBackoff(10*time.Millisecond))
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		time.Sleep(300*time.Millisecond + 3*res)
		if n.Load() != 2 {
			t.Fatalf("ran %d times, want 2", n.Load())
		}
	})
	t.Run("permanent error is not retried", func(t *testing.T) {
		q := start(t)
		var n atomic.Int32
		q.Register("a", func(context.Context, queue.Job) error { n.Add(1); return queue.Permanent(errors.New("no")) },
			queue.WithAttempts(5), queue.WithBackoff(10*time.Millisecond))
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		time.Sleep(200*time.Millisecond + 3*res)
		if n.Load() != 1 {
			t.Fatalf("ran %d times", n.Load())
		}
	})
	t.Run("a panic is a failure, not a crash", func(t *testing.T) {
		q := start(t)
		var n atomic.Int32
		got := make(chan struct{})
		q.Register("a", func(context.Context, queue.Job) error {
			if n.Add(1) == 1 {
				panic("kaboom")
			}
			close(got)
			return nil
		}, queue.WithAttempts(2), queue.WithBackoff(10*time.Millisecond))
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		select {
		case <-got:
		case <-time.After(patience):
			t.Fatal("no retry after panic")
		}
	})
	t.Run("handler timeout cancels its ctx", func(t *testing.T) {
		q := start(t)
		res := make(chan error, 1)
		q.Register("a", func(c context.Context, _ queue.Job) error {
			<-c.Done()
			res <- c.Err()
			return nil
		}, queue.WithTimeout(50*time.Millisecond))
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		select {
		case err := <-res:
			if !errors.Is(err, context.DeadlineExceeded) {
				t.Fatalf("err %v", err)
			}
		case <-time.After(patience):
			t.Fatal("timeout not applied")
		}
	})
	t.Run("schedule", func(t *testing.T) {
		q := start(t)
		if err := q.Schedule("bad", "not a cron", "a", nil); err == nil {
			t.Fatal("invalid spec must fail")
		}
		got := make(chan queue.Job, 4)
		q.Register("a", func(_ context.Context, j queue.Job) error { got <- j; return nil })
		if err := q.Schedule("every-second", "* * * * * *", "a", []byte("s")); err != nil {
			// 5-field specs only: a minute is too slow to wait for, so only check it parses.
			if err2 := q.Schedule("every-minute", "* * * * *", "a", []byte("s")); err2 != nil {
				t.Fatalf("5-field spec must parse: %v", err2)
			}
		}
		_ = q.Start(ctx)
	})
	t.Run("close waits for running jobs", func(t *testing.T) {
		q := newQueue(t)
		started := make(chan struct{})
		var finished atomic.Bool
		q.Register("a", func(context.Context, queue.Job) error {
			close(started)
			time.Sleep(100 * time.Millisecond)
			finished.Store(true)
			return nil
		})
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		<-started
		c, cancel := context.WithTimeout(ctx, 3*time.Second)
		defer cancel()
		if err := q.Close(c); err != nil {
			t.Fatal(err)
		}
		if !finished.Load() {
			t.Fatal("Close returned before the running job finished")
		}
	})
	// A persistent driver keeps the delayed job for the next worker; it never runs in this one.
	t.Run("close stops delayed jobs here and refuses new ones", func(t *testing.T) {
		q := newQueue(t)
		var n atomic.Int32
		q.Register("a", func(context.Context, queue.Job) error { n.Add(1); return nil })
		_ = q.Start(ctx)
		_, _ = q.EnqueueIn(ctx, 80*time.Millisecond+res, "a", nil)
		_ = q.Close(ctx)
		_ = q.Close(ctx) // idempotent
		if _, err := q.Enqueue(ctx, "a", nil); !errors.Is(err, queue.ErrClosed) {
			t.Fatalf("enqueue after close: %v", err)
		}
		time.Sleep(200*time.Millisecond + 2*res)
		if n.Load() != 0 {
			t.Fatal("delayed job ran after Close")
		}
	})
	t.Run("close cancels a stuck job at the deadline", func(t *testing.T) {
		q := newQueue(t)
		started := make(chan struct{})
		q.Register("a", func(c context.Context, _ queue.Job) error {
			close(started)
			<-c.Done()
			return nil
		}, queue.WithTimeout(0))
		_ = q.Start(ctx)
		_, _ = q.Enqueue(ctx, "a", nil)
		<-started
		c, cancel := context.WithTimeout(ctx, 80*time.Millisecond)
		defer cancel()
		if err := q.Close(c); err == nil {
			t.Fatal("Close must report the deadline")
		}
	})
	t.Run("cancelled ctx", func(t *testing.T) {
		q := start(t)
		cctx, cancel := context.WithCancel(ctx)
		cancel()
		if _, err := q.Enqueue(cctx, "a", nil); err == nil {
			t.Fatal("Enqueue must honour ctx")
		}
	})
}
