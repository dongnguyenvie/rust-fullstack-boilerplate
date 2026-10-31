package events

import (
	"context"
	"errors"
	"log/slog"
	"sync"
	"time"

	"api/component/queue"
)

// Relay drains an Outbox into the queue in the worker role (ENG-474, ENG-488): every interval, and
// at once when a publish of this process commits; a full batch is followed by the next at once.
type Relay struct {
	outbox   Outbox
	log      *slog.Logger
	interval time.Duration

	mu     sync.Mutex
	cancel context.CancelFunc
	done   chan struct{}
}

// NewRelay returns a stopped relay of o.
func NewRelay(o Outbox, log *slog.Logger, interval time.Duration) *Relay {
	if interval <= 0 {
		interval = RelayInterval
	}
	return &Relay{outbox: o, log: log, interval: interval}
}

// Start runs the relay until Close; a second Start does nothing.
func (r *Relay) Start(ctx context.Context) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.done != nil {
		return nil
	}
	base, cancel := context.WithCancel(context.WithoutCancel(ctx))
	r.cancel, r.done = cancel, make(chan struct{})
	go r.run(base, r.done)
	return nil
}

// Close stops the relay and waits for the batch in flight until ctx is done (a batch cut short
// rolls back; its events are relayed on the next start). It runs after the queue drained
// (ENG-575): a batch that meets the closed queue rolls back the same way, quietly.
func (r *Relay) Close(ctx context.Context) error {
	r.mu.Lock()
	cancel, done := r.cancel, r.done
	r.mu.Unlock()
	if done == nil {
		return nil
	}
	cancel()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (r *Relay) run(ctx context.Context, done chan struct{}) {
	defer close(done)
	tick := time.NewTicker(r.interval)
	defer tick.Stop()
	for {
		r.drain(ctx)
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		case <-r.outbox.Woken():
		}
	}
}

// drain relays batches while they come back full.
func (r *Relay) drain(ctx context.Context) {
	for ctx.Err() == nil {
		n, err := r.outbox.RelayOnce(ctx)
		if err != nil {
			if !errors.Is(err, context.Canceled) && !errors.Is(err, queue.ErrClosed) {
				r.log.ErrorContext(ctx, "events: relay failed", "component", "events", "err", err)
			}
			return
		}
		if n < BatchSize {
			return
		}
	}
}
