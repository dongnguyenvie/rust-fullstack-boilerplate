// Package redis is the Redis queue driver (QUEUE_DRIVER=redis) on asynq: jobs persist in Redis, so
// any number of processes enqueue and any number of worker processes run them (ENG-488).
//
// The semantics are those of component/queue (ENG-484..486):
//   - Register binds one handler per exact job name (no prefix matching); a job whose name has no
//     handler fails and is retried. Attempts, backoff and timeout come from the registration.
//   - Enqueue under an id (WithID) leaves a waiting, delayed, retrying or running job with that id
//     alone and replaces a finished or dead one (ENG-484).
//   - Cancel deletes a waiting, delayed or retrying job; a running or unknown one is left alone.
//   - After the last attempt (or a Permanent error) a job is archived (dead) and logged at ERROR.
//   - Schedules run on a cron in every worker process; each tick is claimed with
//     SET NX <prefix>queue:schedule:<id>:<tickUnix> (TTL a day) and enqueued under the id
//     schedule:<id>:<tickUnix>, so a tick fires once across processes (ENG-486, D4).
//   - Close stops the schedules, lets running jobs finish until its ctx is done, then cancels their
//     ctx; waiting and delayed jobs stay in Redis for the next worker (nothing is dropped).
//
// Delays are kept in whole seconds by asynq: a delayed job or a retry may run up to a second
// early or late, plus the poll interval.
package redis

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/hibiken/asynq"
	goredis "github.com/redis/go-redis/v9"
	"github.com/robfig/cron/v3"

	"api/common/ids"
	"api/component/queue"
)

const (
	// unknownMaxRetry is the retry budget of a job enqueued under a name this process did not
	// register: the worker that has the handler may run it (a producer ahead of its worker), and
	// a name nobody handles keeps failing until it is dead (ENG-485).
	unknownMaxRetry = 25
	// unboundedTimeout stands for WithTimeout(0): asynq always bounds a task.
	unboundedTimeout = 24 * time.Hour
	// timeoutMargin lets the handler's own deadline fire before asynq's.
	timeoutMargin = 5 * time.Second
	// tickWindow: a tick that fires up to this late is still keyed by its own time. Specs are
	// 5-field (a minute apart at least), so the previous tick is always outside the window.
	tickWindow = 30 * time.Second
	// tickClaimTTL keeps a tick claim long enough for every process to see it.
	tickClaimTTL = 24 * time.Hour
	// tickTimeout bounds the claim and the enqueue of one tick.
	tickTimeout = 10 * time.Second
	// headerEnqueuedAt carries Job.EnqueuedAt (RFC 3339, UTC).
	headerEnqueuedAt = "enqueued-at"
)

// Options configure the driver.
type Options struct {
	// URL is redis:// or rediss:// with the database in the path (REDIS_URL).
	URL string
	// KeyPrefix starts the asynq queue name and the schedule keys (REDIS_KEY_PREFIX).
	KeyPrefix string
	// Concurrency is how many jobs this process runs at once (default 4).
	Concurrency int
	// ShutdownTimeout bounds how long asynq waits for running jobs on Close before it pushes them
	// back to Redis (default 15s); Close's ctx may end earlier.
	ShutdownTimeout time.Duration
	// PollInterval is how often an idle worker checks for ready jobs and for delayed and retried
	// jobs that are due (default 1s).
	PollInterval time.Duration
}

type registered struct {
	handler queue.Handler
	opts    queue.HandlerOptions
}

// Queue is a Redis-backed queue.Queue.
type Queue struct {
	log    *slog.Logger
	rdb    goredis.UniversalClient
	client *asynq.Client
	insp   *asynq.Inspector
	srv    *asynq.Server
	qname  string
	prefix string
	cron   *cron.Cron
	base   context.Context
	cancel context.CancelFunc

	mu        sync.Mutex
	handlers  map[string]registered
	schedules map[string]struct{}
	started   bool
	closed    bool
}

var _ queue.Queue = (*Queue)(nil)

// New connects to Redis and pings it. Jobs go to the asynq queue <KeyPrefix>jobs.
func New(ctx context.Context, log *slog.Logger, o Options) (*Queue, error) {
	redisOpts, err := goredis.ParseURL(o.URL)
	if err != nil {
		return nil, fmt.Errorf("queue: redis url: %w", err)
	}
	rdb := goredis.NewClient(redisOpts)
	if err := rdb.Ping(ctx).Err(); err != nil {
		_ = rdb.Close()
		return nil, fmt.Errorf("queue: redis ping: %w", err)
	}
	if o.Concurrency <= 0 {
		o.Concurrency = 4
	}
	if o.ShutdownTimeout <= 0 {
		o.ShutdownTimeout = 15 * time.Second
	}
	if o.PollInterval <= 0 {
		o.PollInterval = time.Second
	}
	base, cancel := context.WithCancel(context.Background())
	q := &Queue{
		log:       log,
		rdb:       rdb,
		client:    asynq.NewClientFromRedisClient(rdb),
		insp:      asynq.NewInspectorFromRedisClient(rdb),
		qname:     o.KeyPrefix + "jobs",
		prefix:    o.KeyPrefix,
		cron:      cron.New(cron.WithLocation(time.UTC)),
		base:      base,
		cancel:    cancel,
		handlers:  make(map[string]registered),
		schedules: make(map[string]struct{}),
	}
	q.srv = asynq.NewServerFromRedisClient(rdb, asynq.Config{
		Concurrency:              o.Concurrency,
		Queues:                   map[string]int{q.qname: 1},
		BaseContext:              func() context.Context { return q.base },
		RetryDelayFunc:           q.retryDelay,
		IsFailure:                q.isFailure,
		ErrorHandler:             asynq.ErrorHandlerFunc(q.handleError),
		Logger:                   logger{log: log},
		LogLevel:                 asynq.WarnLevel,
		ShutdownTimeout:          o.ShutdownTimeout,
		TaskCheckInterval:        o.PollInterval,
		DelayedTaskCheckInterval: o.PollInterval,
	})
	return q, nil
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

func (q *Queue) handlerOf(name string) (registered, bool) {
	q.mu.Lock()
	defer q.mu.Unlock()
	reg, ok := q.handlers[name]
	return reg, ok
}

// Schedule implements queue.Registry. The spec is 5-field cron in UTC (a CRON_TZ= prefix names
// another zone); @every is refused, its ticks would not line up across processes.
func (q *Queue) Schedule(id, spec, name string, payload []byte) error {
	full := spec
	if !strings.HasPrefix(spec, "CRON_TZ=") && !strings.HasPrefix(spec, "TZ=") {
		full = "CRON_TZ=UTC " + spec
	}
	sched, err := cron.ParseStandard(full)
	if err != nil {
		return fmt.Errorf("queue: schedule %q: %w", id, err)
	}
	if _, every := sched.(cron.ConstantDelaySchedule); every {
		return fmt.Errorf("queue: schedule %q: @every is not supported, use a cron spec", id)
	}
	q.mu.Lock()
	if _, dup := q.schedules[id]; dup {
		q.mu.Unlock()
		return fmt.Errorf("queue: schedule %q registered twice", id)
	}
	q.schedules[id] = struct{}{}
	started := q.started
	q.mu.Unlock()

	body := append([]byte(nil), payload...)
	q.cron.Schedule(sched, cron.FuncJob(func() { q.tick(id, sched, name, body) }))
	if started {
		ctx, cancel := context.WithTimeout(q.base, tickTimeout)
		defer cancel()
		if err := q.rdb.SAdd(ctx, q.schedulesKey(), id).Err(); err != nil {
			q.log.Warn("queue: schedule not recorded", "schedule", id, "err", err)
		}
	}
	return nil
}

func (q *Queue) schedulesKey() string { return q.prefix + "queue:schedules" }

// tick claims this tick of schedule id across processes and enqueues its job once.
func (q *Queue) tick(id string, sched cron.Schedule, name string, payload []byte) {
	now := time.Now()
	at := sched.Next(now.Add(-tickWindow))
	unix := strconv.FormatInt(at.Unix(), 10)
	ctx, cancel := context.WithTimeout(q.base, tickTimeout)
	defer cancel()
	won, err := q.rdb.SetNX(ctx, q.prefix+"queue:schedule:"+id+":"+unix, claimOwner(), tickClaimTTL).Result()
	if err != nil {
		q.log.Error("queue: schedule tick lost, claim failed", "schedule", id, "job", name, "tick", at, "err", err)
		return
	}
	if !won {
		return // another process has this tick
	}
	if _, err := q.Enqueue(ctx, name, payload, queue.WithID("schedule:"+id+":"+unix)); err != nil {
		q.log.Error("queue: schedule tick lost, enqueue failed", "schedule", id, "job", name, "tick", at, "err", err)
	}
}

func claimOwner() string {
	host, _ := os.Hostname() // only a label for whoever reads the key
	return host + ":" + strconv.Itoa(os.Getpid())
}

// Enqueue implements queue.Enqueuer.
func (q *Queue) Enqueue(ctx context.Context, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	return q.EnqueueIn(ctx, 0, name, payload, opts...)
}

// EnqueueIn implements queue.Enqueuer.
func (q *Queue) EnqueueIn(ctx context.Context, delay time.Duration, name string, payload []byte, opts ...queue.EnqueueOption) (string, error) {
	if q.isClosed() {
		return "", queue.ErrClosed
	}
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
	maxRetry, timeout := unknownMaxRetry, queue.DefaultHandlerOptions.Timeout
	if reg, ok := q.handlerOf(name); ok {
		maxRetry, timeout = reg.opts.MaxAttempts-1, reg.opts.Timeout
	}
	if timeout <= 0 {
		timeout = unboundedTimeout
	}
	task := asynq.NewTaskWithHeaders(name, payload, map[string]string{
		headerEnqueuedAt: time.Now().UTC().Format(time.RFC3339Nano),
	})
	aopts := []asynq.Option{
		asynq.Queue(q.qname),
		asynq.TaskID(o.ID),
		asynq.MaxRetry(max(maxRetry, 0)),
		asynq.Timeout(timeout + timeoutMargin),
	}
	if delay > 0 {
		aopts = append(aopts, asynq.ProcessIn(delay))
	}
	// Two rounds: a finished or dead job under the id is deleted once, then the enqueue retried.
	for range 2 {
		_, err := q.client.EnqueueContext(ctx, task, aopts...)
		if err == nil || !errors.Is(err, asynq.ErrTaskIDConflict) {
			if err != nil {
				return "", fmt.Errorf("queue: enqueue %s: %w", name, err)
			}
			return o.ID, nil
		}
		replaced, err := q.dropFinished(o.ID)
		if err != nil {
			return "", fmt.Errorf("queue: enqueue %s: %w", name, err)
		}
		if !replaced {
			return o.ID, nil // waiting, delayed, retrying or running: a run is coming (ENG-484)
		}
	}
	return o.ID, nil // another process enqueued the id in between
}

// dropFinished deletes a completed or archived job under id so the id can be enqueued again; it
// reports whether the id is free now.
func (q *Queue) dropFinished(id string) (bool, error) {
	info, err := q.insp.GetTaskInfo(q.qname, id)
	if errors.Is(err, asynq.ErrTaskNotFound) {
		return true, nil
	}
	if err != nil {
		return false, err
	}
	switch info.State {
	case asynq.TaskStateCompleted, asynq.TaskStateArchived:
		if err := q.insp.DeleteTask(q.qname, id); err != nil && !errors.Is(err, asynq.ErrTaskNotFound) {
			return false, err
		}
		return true, nil
	default:
		return false, nil
	}
}

// Cancel implements queue.Enqueuer.
func (q *Queue) Cancel(ctx context.Context, id string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	info, err := q.insp.GetTaskInfo(q.qname, id)
	if errors.Is(err, asynq.ErrTaskNotFound) || errors.Is(err, asynq.ErrQueueNotFound) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("queue: cancel %s: %w", id, err)
	}
	switch info.State {
	case asynq.TaskStatePending, asynq.TaskStateScheduled, asynq.TaskStateRetry:
		// It may have started in between: a running job cannot be deleted and is left alone.
		if err := q.insp.DeleteTask(q.qname, id); err != nil && !errors.Is(err, asynq.ErrTaskNotFound) {
			q.log.WarnContext(ctx, "queue: cancel skipped", "id", id, "err", err)
		}
	}
	return nil
}

// Start implements queue.Queue: it records the registered schedules (removing the ids no longer
// registered, ENG-486), starts the asynq server and the schedule cron.
func (q *Queue) Start(ctx context.Context) error {
	q.mu.Lock()
	if q.closed {
		q.mu.Unlock()
		return queue.ErrClosed
	}
	if q.started {
		q.mu.Unlock()
		return nil
	}
	q.started = true
	scheduled := make([]string, 0, len(q.schedules))
	for id := range q.schedules {
		scheduled = append(scheduled, id)
	}
	q.mu.Unlock()

	if err := q.keepSchedules(ctx, scheduled); err != nil {
		return err
	}
	if err := q.srv.Start(asynq.HandlerFunc(q.process)); err != nil {
		return fmt.Errorf("queue: start: %w", err)
	}
	q.cron.Start()
	return nil
}

// keepSchedules makes the set of schedule ids in Redis exactly the registered ones.
func (q *Queue) keepSchedules(ctx context.Context, ids []string) error {
	known, err := q.rdb.SMembers(ctx, q.schedulesKey()).Result()
	if err != nil {
		return fmt.Errorf("queue: read schedules: %w", err)
	}
	keep := make(map[string]struct{}, len(ids))
	for _, id := range ids {
		keep[id] = struct{}{}
	}
	var gone []any
	for _, id := range known {
		if _, ok := keep[id]; !ok {
			gone = append(gone, id)
		}
	}
	pipe := q.rdb.TxPipeline()
	if len(gone) > 0 {
		pipe.SRem(ctx, q.schedulesKey(), gone...)
	}
	if len(ids) > 0 {
		members := make([]any, len(ids))
		for i, id := range ids {
			members[i] = id
		}
		pipe.SAdd(ctx, q.schedulesKey(), members...)
	}
	if _, err := pipe.Exec(ctx); err != nil {
		return fmt.Errorf("queue: record schedules: %w", err)
	}
	if len(gone) > 0 {
		q.log.InfoContext(ctx, "queue: schedules no longer registered removed", "schedules", gone)
	}
	return nil
}

// process runs one asynq task with the handler registered under its exact name.
func (q *Queue) process(ctx context.Context, t *asynq.Task) (err error) {
	reg, ok := q.handlerOf(t.Type())
	if !ok {
		return fmt.Errorf("queue: no handler for job %q", t.Type())
	}
	id, _ := asynq.GetTaskID(ctx)
	retried, _ := asynq.GetRetryCount(ctx)
	job := queue.Job{ID: id, Name: t.Type(), Payload: t.Payload(), Attempt: retried + 1}
	if at, perr := time.Parse(time.RFC3339Nano, t.Headers()[headerEnqueuedAt]); perr == nil {
		job.EnqueuedAt = at
	}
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
	if err := reg.handler(ctx, job); err != nil {
		if queue.IsPermanent(err) {
			return fmt.Errorf("%w (%w)", err, asynq.SkipRetry)
		}
		return err
	}
	return nil
}

// shuttingDown reports that Close cancelled the running jobs at its deadline.
func (q *Queue) shuttingDown(err error) bool {
	return q.base.Err() != nil && errors.Is(err, context.Canceled)
}

// isFailure: a job cut off by shutdown is retried without spending an attempt.
func (q *Queue) isFailure(err error) bool { return !q.shuttingDown(err) }

// retryDelay is the backoff of the job's registration (asynq passes the retries so far).
func (q *Queue) retryDelay(retried int, err error, t *asynq.Task) time.Duration {
	if q.shuttingDown(err) {
		return 0
	}
	o := queue.DefaultHandlerOptions
	if reg, ok := q.handlerOf(t.Type()); ok {
		o = reg.opts
	}
	return o.RetryDelay(retried + 1)
}

// handleError logs every failed attempt: WARN when a retry follows, ERROR when the job is dead
// (archived; ENG-79, ENG-485).
func (q *Queue) handleError(ctx context.Context, t *asynq.Task, err error) {
	id, _ := asynq.GetTaskID(ctx)
	retried, _ := asynq.GetRetryCount(ctx)
	maxRetry, _ := asynq.GetMaxRetry(ctx)
	attrs := []any{"job", t.Type(), "id", id, "attempt", retried + 1, "err", err}
	switch {
	case errors.Is(err, asynq.SkipRetry) || retried >= maxRetry:
		q.log.Error("queue: dead letter", attrs...)
	case q.shuttingDown(err):
		q.log.Warn("queue: job interrupted by shutdown, back in the queue", attrs...)
	default:
		q.log.Warn("queue: job failed, retrying", append(attrs, "retryIn", q.retryDelay(retried, err, t))...)
	}
}

func (q *Queue) isClosed() bool {
	q.mu.Lock()
	defer q.mu.Unlock()
	return q.closed
}

// Close implements queue.Queue: schedules stop, new jobs are refused, running jobs finish until
// ctx is done, then their ctx is cancelled and Close returns without waiting for a handler that
// ignores it (asynq puts an unfinished job back in Redis). Waiting and delayed jobs stay in Redis.
func (q *Queue) Close(ctx context.Context) error {
	q.mu.Lock()
	if q.closed {
		q.mu.Unlock()
		return nil
	}
	q.closed = true
	started := q.started
	q.mu.Unlock()

	var err error
	stopped := q.cron.Stop().Done()
	select {
	case <-stopped:
	case <-ctx.Done():
	}
	done := make(chan struct{})
	go func() {
		if started {
			q.srv.Shutdown()
		}
		close(done)
	}()
	select {
	case <-done:
	case <-ctx.Done():
		err = ctx.Err()
		q.log.Warn("queue: running jobs cancelled at the shutdown deadline")
	}
	q.cancel()
	go func() {
		<-done
		// The asynq client, inspector and server share this connection and do not close it.
		_ = q.rdb.Close()
	}()
	return err
}

// logger routes asynq's own logs to slog.
type logger struct{ log *slog.Logger }

func (l logger) Debug(args ...any) { l.log.Debug("asynq: " + fmt.Sprint(args...)) }
func (l logger) Info(args ...any)  { l.log.Info("asynq: " + fmt.Sprint(args...)) }
func (l logger) Warn(args ...any)  { l.log.Warn("asynq: " + fmt.Sprint(args...)) }
func (l logger) Error(args ...any) { l.log.Error("asynq: " + fmt.Sprint(args...)) }
func (l logger) Fatal(args ...any) {
	l.log.Error("asynq: " + fmt.Sprint(args...))
	os.Exit(1)
}
