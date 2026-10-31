// Package memory is the in-process queue driver (QUEUE_DRIVER=memory): a worker pool fed by a
// channel, delayed jobs and retries on timers, cron schedules with robfig/cron. Jobs live only in
// this process: Close finishes the running ones until its deadline and logs at WARN how many
// waiting and delayed jobs it drops, by name (ENG-575).
package memory

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/robfig/cron/v3"

	"api/common/ids"
	"api/component/queue"
)

// ErrFull is returned by Enqueue when the ready buffer stays full for FullWait: a request never
// blocks on a busy queue (ENG-575); the caller handles it like any queue failure.
var ErrFull = errors.New("queue: memory buffer full")

// FullWait is how long Enqueue waits for room in a full ready buffer.
const FullWait = 100 * time.Millisecond

// delayed is a job waiting on its timer.
type delayed struct {
	timer *time.Timer
	name  string
}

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
	waiting  map[string]struct{} // ids queued, delayed or running, for dedupe
	timers   map[string]delayed  // delayed jobs by id, for Cancel
	running  map[string]string   // name of each running job by id, for the shutdown log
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
		timers:   make(map[string]delayed),
		running:  make(map[string]string),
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
		// A tick waits for room in the buffer (no request waits on it); Close unblocks it.
		if _, err := q.enqueue(q.base, 0, -1, name, body, queue.WithID("schedule:"+id)); err != nil {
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

// EnqueueIn implements queue.Enqueuer. A full ready buffer answers ErrFull after FullWait.
func (q *Queue) EnqueueIn(ctx context.Context, delay time.Duration, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	return q.enqueue(ctx, delay, FullWait, name, payload, opts...)
}

// enqueue adds a job; wait bounds the wait for room in a full buffer (negative: until ctx or Close).
func (q *Queue) enqueue(ctx context.Context, delay, wait time.Duration, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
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
	if err := q.push(ctx, job, wait); err != nil {
		q.forget(job.ID)
		if errors.Is(err, ErrFull) {
			q.log.WarnContext(ctx, "queue: buffer full, job refused", "job", name, "id", job.ID)
		}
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
	if d, ok := q.timers[id]; ok {
		d.timer.Stop()
		delete(q.timers, id)
		delete(q.waiting, id)
	}
	return nil
}

func (q *Queue) later(job queue.Job, delay time.Duration) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.closed {
		delete(q.waiting, job.ID)
		q.log.Warn("queue: dropped on shutdown", "waiting", 0, "delayed", 1, "jobs", map[string]int{job.Name: 1})
		return
	}
	q.timers[job.ID] = delayed{name: job.Name, timer: time.AfterFunc(delay, func() {
		q.mu.Lock()
		_, live := q.timers[job.ID]
		delete(q.timers, job.ID)
		q.mu.Unlock()
		if !live {
			return
		}
		// A due job waits for room in the buffer (no request waits on it); Close unblocks it.
		if err := q.push(q.base, job, -1); err != nil {
			q.forget(job.ID)
			if errors.Is(err, queue.ErrClosed) {
				q.log.Warn("queue: dropped on shutdown", "waiting", 0, "delayed", 1, "jobs", map[string]int{job.Name: 1})
			} else {
				q.log.Warn("queue: delayed job dropped", "job", job.Name, "id", job.ID, "err", err)
			}
		}
	})}
}

// push hands job to the workers; wait bounds the wait for room (negative: until ctx or Close).
func (q *Queue) push(ctx context.Context, job queue.Job, wait time.Duration) error {
	select {
	case <-q.quit:
		return queue.ErrClosed
	default:
	}
	select {
	case q.ready <- job:
		return nil
	default:
	}
	var full <-chan time.Time
	if wait >= 0 {
		t := time.NewTimer(wait)
		defer t.Stop()
		full = t.C
	}
	select {
	case q.ready <- job:
		return nil
	case <-q.quit:
		return queue.ErrClosed
	case <-ctx.Done():
		return ctx.Err()
	case <-full:
		return ErrFull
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
		default:
		}
		select {
		case <-q.quit:
			return
		case job := <-q.ready:
			q.mu.Lock()
			q.running[job.ID] = job.Name
			q.mu.Unlock()
			retrying := q.run(job)
			q.mu.Lock()
			delete(q.running, job.ID)
			if !retrying {
				// Only now: until the run ends, an enqueue with the same id is a no-op, so one id
				// never runs twice at once (ENG-484).
				delete(q.waiting, job.ID)
			}
			q.mu.Unlock()
		}
	}
}

// run calls the handler of job and reports whether a retry is scheduled (its id stays waiting).
func (q *Queue) run(job queue.Job) bool {
	q.mu.Lock()
	reg, ok := q.handlers[job.Name]
	q.mu.Unlock()
	if !ok {
		q.log.Error("queue: dead letter, no handler", "job", job.Name, "id", job.ID)
		return false
	}
	err := q.call(reg, job)
	if err == nil {
		return false
	}
	if job.Attempt < reg.opts.MaxAttempts && !queue.IsPermanent(err) {
		delay := reg.opts.RetryDelay(job.Attempt)
		q.log.Warn("queue: job failed, retrying", "job", job.Name, "id", job.ID, "attempt", job.Attempt, "retryIn", delay, "err", err)
		next := job
		next.Attempt++
		q.mu.Lock()
		closed := q.closed
		q.mu.Unlock()
		if !closed {
			q.later(next, delay)
			return true
		}
		q.log.Warn("queue: dropped on shutdown", "waiting", 0, "delayed", 1, "jobs", map[string]int{job.Name: 1}, "err", err)
		return false
	}
	q.log.Error("queue: dead letter", "job", job.Name, "id", job.ID, "attempt", job.Attempt, "err", err)
	return false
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

// Close implements queue.Queue: schedules stop, new jobs are refused, running jobs finish until
// ctx is done, then their ctx is cancelled and Close returns without waiting for a handler that
// ignores it. Waiting and delayed jobs are dropped and logged at WARN with their names (ENG-575).
func (q *Queue) Close(ctx context.Context) error {
	q.mu.Lock()
	if q.closed {
		q.mu.Unlock()
		return nil
	}
	q.closed = true
	dropped := map[string]int{}
	nDelayed := 0
	for id, d := range q.timers {
		// A timer that already fired finds its entry gone and pushes nothing: dropped too.
		d.timer.Stop()
		dropped[d.name]++
		nDelayed++
		delete(q.timers, id)
	}
	q.mu.Unlock()

	close(q.quit)
	<-q.cron.Stop().Done()

	done := make(chan struct{})
	go func() {
		q.wg.Wait()
		close(done)
	}()
	var err error
	select {
	case <-done:
	case <-ctx.Done():
		err = ctx.Err()
		q.mu.Lock()
		stuck := map[string]int{}
		for _, name := range q.running {
			stuck[name]++
		}
		nRunning := len(q.running)
		q.mu.Unlock()
		if nRunning > 0 {
			q.log.Warn("queue: running jobs abandoned at the shutdown deadline", "running", nRunning, "jobs", stuck)
		}
	}
	q.cancel()

	nWaiting := 0
	for drained := false; !drained; {
		select {
		case job := <-q.ready:
			dropped[job.Name]++
			nWaiting++
		default:
			drained = true
		}
	}
	if nWaiting+nDelayed > 0 {
		q.log.Warn("queue: dropped on shutdown", "waiting", nWaiting, "delayed", nDelayed, "jobs", dropped)
	}
	return err
}
