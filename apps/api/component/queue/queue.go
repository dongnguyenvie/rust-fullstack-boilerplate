// Package queue runs named background jobs: enqueue now or after a delay, retries with
// exponential backoff, cron schedules. It replaces BullMQ. Implementations live in sub-packages
// (memory/ runs in the API process; a shared driver later, with cmd/worker) and behave the same.
package queue

import (
	"context"
	"errors"
	"time"
)

// ErrClosed is returned by a queue after Close.
var ErrClosed = errors.New("queue: closed")

// Job is one run of a handler.
type Job struct {
	ID      string
	Name    string
	Payload []byte
	// Attempt is 1 on the first run.
	Attempt    int
	EnqueuedAt time.Time
}

// Handler runs a job. A returned error retries the job (unless wrapped with Permanent); after the
// last attempt the job is dead-lettered (logged).
type Handler func(ctx context.Context, job Job) error

// HandlerOptions tune the retries of one job name.
type HandlerOptions struct {
	MaxAttempts int
	// Backoff is the delay before the second attempt; it doubles each time, capped at MaxBackoff.
	Backoff time.Duration
	Timeout time.Duration
}

// MaxBackoff caps the retry delay.
const MaxBackoff = time.Hour

// DefaultHandlerOptions apply when Register gets no option.
var DefaultHandlerOptions = HandlerOptions{MaxAttempts: 3, Backoff: 5 * time.Second, Timeout: 5 * time.Minute}

// HandlerOption changes HandlerOptions.
type HandlerOption func(*HandlerOptions)

// WithAttempts sets the number of attempts (at least 1).
func WithAttempts(n int) HandlerOption { return func(o *HandlerOptions) { o.MaxAttempts = max(n, 1) } }

// WithBackoff sets the first retry delay.
func WithBackoff(d time.Duration) HandlerOption { return func(o *HandlerOptions) { o.Backoff = d } }

// WithTimeout bounds one attempt.
func WithTimeout(d time.Duration) HandlerOption { return func(o *HandlerOptions) { o.Timeout = d } }

// RetryDelay is the backoff before attempt+1 after attempt failed.
func (o HandlerOptions) RetryDelay(attempt int) time.Duration {
	d := o.Backoff
	for i := 1; i < attempt && d < MaxBackoff; i++ {
		d *= 2
	}
	return min(d, MaxBackoff)
}

// EnqueueOptions tune one enqueue.
type EnqueueOptions struct {
	// ID dedupes: while a job with this id waits, another enqueue with it is a no-op.
	ID string
}

// EnqueueOption changes EnqueueOptions.
type EnqueueOption func(*EnqueueOptions)

// WithID sets the job id (deduplication key, and the handle for Cancel).
func WithID(id string) EnqueueOption { return func(o *EnqueueOptions) { o.ID = id } }

// Enqueuer adds jobs; modules receive it in their Deps.
type Enqueuer interface {
	Enqueue(ctx context.Context, name string, payload []byte, opts ...EnqueueOption) (string, error)
	EnqueueIn(ctx context.Context, delay time.Duration, name string, payload []byte, opts ...EnqueueOption) (string, error)
	// Cancel removes a waiting job; a running or unknown job is left alone.
	Cancel(ctx context.Context, id string) error
}

// Registry binds handlers and schedules; a module receives it in Jobs.
type Registry interface {
	Register(name string, h Handler, opts ...HandlerOption)
	// Schedule enqueues name with payload on a 5-field cron spec in UTC; id names the schedule and
	// dedupes its runs.
	Schedule(id, spec, name string, payload []byte) error
}

// Queue is the whole component.
type Queue interface {
	Enqueuer
	Registry
	// Start runs the handlers and schedules in this process (the worker role).
	Start(ctx context.Context) error
	// Close stops taking jobs and waits for running ones until ctx is done.
	Close(ctx context.Context) error
}

type permanent struct{ err error }

func (p permanent) Error() string { return p.err.Error() }
func (p permanent) Unwrap() error { return p.err }

// Permanent marks err as not worth a retry.
func Permanent(err error) error { return permanent{err: err} }

// IsPermanent reports an error made with Permanent.
func IsPermanent(err error) bool {
	var p permanent
	return errors.As(err, &p)
}
