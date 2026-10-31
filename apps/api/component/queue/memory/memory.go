// Package memory is the in-process queue driver (QUEUE_DRIVER=memory): a worker pool fed by a
// channel, delayed jobs and retries on timers, cron schedules with robfig/cron. Jobs live only in
// this process: they are lost on restart.
package memory

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/robfig/cron/v3"

	"api/common/ids"
	"api/component/queue"
)

type registered struct {
	handler queue.Handler
	opts    queue.HandlerOptions
}

// Queue is a concurrency-safe in-memory queue.Queue.
type Queue struct {
	log     *slog.Logger
	workers int

	mu       sync.Mutex
	handlers map[string]registered
	waiting  map[string]struct{}    // ids queued or delayed, for dedupe
	timers   map[string]*time.Timer // delayed jobs by id, for Cancel
	started  bool
	closed   bool

	ready  chan queue.Job
	quit   chan struct{}
	wg     sync.WaitGroup
	cron   *cron.Cron
	base   context.Context
	cancel context.CancelFunc
}

var _ queue.Queue = (*Queue)(nil)

// New returns a queue with the given number of workers and ready-buffer size.
func New(log *slog.Logger, workers, buffer int) *Queue {
	if workers <= 0 {
		workers = 4
	}
	if buffer <= 0 {
		buffer = 1024
	}
	base, cancel := context.WithCancel(context.Background())
	return &Queue{
		log:      log,
		workers:  workers,
		handlers: make(map[string]registered),
		waiting:  make(map[string]struct{}),
		timers:   make(map[string]*time.Timer),
		ready:    make(chan queue.Job, buffer),
		quit:     make(chan struct{}),
		cron:     cron.New(cron.WithLocation(time.UTC)),
		base:     base,
		cancel:   cancel,
	}
}

// Register implements queue.Registry.
func (q *Queue) Register(name string, h queue.Handler, opts ...queue.HandlerOption) {
	o := queue.DefaultHandlerOptions
	for _, opt := range opts {
		opt(&o)
	}
	q.mu.Lock()
	defer q.mu.Unlock()
	if _, dup := q.handlers[name]; dup {
		panic(fmt.Sprintf("queue: handler %q registered twice", name))
	}
	q.handlers[name] = registered{handler: h, opts: o}
}

// Schedule implements queue.Registry.
func (q *Queue) Schedule(id, spec, name string, payload []byte) error {
	body := append([]byte(nil), payload...)
	_, err := q.cron.AddFunc(spec, func() {
		if _, err := q.Enqueue(q.base, name, body, queue.WithID("schedule:"+id)); err != nil {
			q.log.Warn("queue: schedule enqueue failed", "schedule", id, "job", name, "err", err)
		}
	})
	if err != nil {
		return fmt.Errorf("queue: schedule %q: %w", id, err)
	}
	return nil
}

// Enqueue implements queue.Enqueuer.
func (q *Queue) Enqueue(ctx context.Context, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	return q.EnqueueIn(ctx, 0, name, payload, opts...)
}

// EnqueueIn implements queue.Enqueuer.
func (q *Queue) EnqueueIn(ctx context.Context, delay time.Duration, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}
	var o queue.EnqueueOptions
	for _, opt := range opts {
		opt(&o)
	}
	if o.ID == "" {
		o.ID = ids.New()
	}
	job := queue.Job{ID: o.ID, Name: name, Payload: append([]byte(nil), payload...), Attempt: 1, EnqueuedAt: time.Now().UTC()}

	q.mu.Lock()
	if q.closed {
		q.mu.Unlock()
		return "", queue.ErrClosed
	}
	if _, dup := q.waiting[job.ID]; dup {
		q.mu.Unlock()
		return job.ID, nil
	}
	q.waiting[job.ID] = struct{}{}
	q.mu.Unlock()

	if delay > 0 {
		q.later(job, delay)
		return job.ID, nil
	}
	if err := q.push(ctx, job); err != nil {
		q.forget(job.ID)
		return "", err
	}
	return job.ID, nil
}

// Cancel implements queue.Enqueuer.
func (q *Queue) Cancel(ctx context.Context, id string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	q.mu.Lock()
	defer q.mu.Unlock()
	if t, ok := q.timers[id]; ok {
		t.Stop()
		delete(q.timers, id)
		delete(q.waiting, id)
	}
	return nil
}

func (q *Queue) later(job queue.Job, delay time.Duration) {
	q.mu.Lock()
	defer q.mu.Unlock()
	q.timers[job.ID] = time.AfterFunc(delay, func() {
		q.mu.Lock()
		_, live := q.timers[job.ID]
		delete(q.timers, job.ID)
		q.mu.Unlock()
		if !live {
			return
		}
		if err := q.push(q.base, job); err != nil {
			q.forget(job.ID)
			q.log.Warn("queue: delayed job dropped", "job", job.Name, "id", job.ID, "err", err)
		}
	})
}

func (q *Queue) push(ctx context.Context, job queue.Job) error {
	select {
	case q.ready <- job:
		return nil
	case <-q.quit:
		return queue.ErrClosed
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (q *Queue) forget(id string) {
	q.mu.Lock()
	delete(q.waiting, id)
	q.mu.Unlock()
}

// Start implements queue.Queue.
func (q *Queue) Start(context.Context) error {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.closed {
		return queue.ErrClosed
	}
	if q.started {
		return nil
	}
	q.started = true
	for range q.workers {
		q.wg.Add(1)
		go q.work()
	}
	q.cron.Start()
	return nil
}

func (q *Queue) work() {
	defer q.wg.Done()
	for {
		select {
		case <-q.quit:
			return
		case job := <-q.ready:
			q.forget(job.ID)
			q.run(job)
		}
	}
}

func (q *Queue) run(job queue.Job) {
	q.mu.Lock()
	reg, ok := q.handlers[job.Name]
	q.mu.Unlock()
	if !ok {
		q.log.Error("queue: dead letter, no handler", "job", job.Name, "id", job.ID)
		return
	}
	err := q.call(reg, job)
	if err == nil {
		return
	}
	if job.Attempt < reg.opts.MaxAttempts && !queue.IsPermanent(err) {
		delay := reg.opts.RetryDelay(job.Attempt)
		q.log.Warn("queue: job failed, retrying", "job", job.Name, "id", job.ID, "attempt", job.Attempt, "retryIn", delay, "err", err)
		next := job
		next.Attempt++
		q.mu.Lock()
		closed := q.closed
		if !closed {
			q.waiting[next.ID] = struct{}{}
		}
		q.mu.Unlock()
		if !closed {
			q.later(next, delay)
			return
		}
	}
	q.log.Error("queue: dead letter", "job", job.Name, "id", job.ID, "attempt", job.Attempt, "err", err)
}

func (q *Queue) call(reg registered, job queue.Job) (err error) {
	ctx := q.base
	if reg.opts.Timeout > 0 {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, reg.opts.Timeout)
		defer cancel()
	}
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("queue: handler panic: %v", r)
		}
	}()
	return reg.handler(ctx, job)
}

// Close implements queue.Queue: schedules stop, waiting delayed jobs are dropped, running jobs
// finish until ctx is done, then their ctx is cancelled.
func (q *Queue) Close(ctx context.Context) error {
	q.mu.Lock()
	if q.closed {
		q.mu.Unlock()
		return nil
	}
	q.closed = true
	for id, t := range q.timers {
		t.Stop()
		delete(q.timers, id)
	}
	q.mu.Unlock()

	<-q.cron.Stop().Done()
	close(q.quit)

	done := make(chan struct{})
	go func() {
		q.wg.Wait()
		close(done)
	}()
	select {
	case <-done:
		q.cancel()
		return nil
	case <-ctx.Done():
		q.cancel()
		<-done
		return ctx.Err()
	}
}
