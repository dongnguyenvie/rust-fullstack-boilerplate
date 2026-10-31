// Package memory is the in-process pub/sub driver (PUBSUB_DRIVER=memory).
package memory

import (
	"context"
	"errors"
	"sync"
	"time"

	"api/component/pubsub"
)

// ErrClosed is returned after Close.
var ErrClosed = errors.New("pubsub: closed")

// PubSub is a concurrency-safe in-memory pubsub.PubSub.
type PubSub struct {
	mu     sync.RWMutex
	topics map[string]map[*subscription]struct{}
	buffer int
	closed bool
}

var _ pubsub.PubSub = (*PubSub)(nil)

// New returns a pub/sub whose subscribers buffer up to buffer messages each.
func New(buffer int) *PubSub {
	if buffer <= 0 {
		buffer = 64
	}
	return &PubSub{topics: make(map[string]map[*subscription]struct{}), buffer: buffer}
}

type subscription struct {
	ps    *PubSub
	topic string
	ch    chan pubsub.Message
	done  chan struct{}
	once  sync.Once
}

func (s *subscription) C() <-chan pubsub.Message { return s.ch }

func (s *subscription) Close() {
	s.once.Do(func() {
		s.ps.mu.Lock()
		if subs, ok := s.ps.topics[s.topic]; ok {
			delete(subs, s)
			if len(subs) == 0 {
				delete(s.ps.topics, s.topic)
			}
		}
		s.ps.mu.Unlock()
		close(s.ch)
		close(s.done)
	})
}

// Publish implements pubsub.PubSub. It never blocks on a slow subscriber.
func (p *PubSub) Publish(ctx context.Context, topic string, payload []byte) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	p.mu.RLock()
	defer p.mu.RUnlock()
	if p.closed {
		return ErrClosed
	}
	now := time.Now().UTC()
	for s := range p.topics[topic] {
		msg := pubsub.Message{Topic: topic, Payload: append([]byte(nil), payload...), PublishedAt: now}
		select {
		case s.ch <- msg:
		default: // buffer full: at-most-once delivery drops it
		}
	}
	return nil
}

// Subscribe implements pubsub.PubSub.
func (p *PubSub) Subscribe(ctx context.Context, topic string) (pubsub.Subscription, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	s := &subscription{ps: p, topic: topic, ch: make(chan pubsub.Message, p.buffer), done: make(chan struct{})}
	p.mu.Lock()
	if p.closed {
		p.mu.Unlock()
		return nil, ErrClosed
	}
	if p.topics[topic] == nil {
		p.topics[topic] = make(map[*subscription]struct{})
	}
	p.topics[topic][s] = struct{}{}
	p.mu.Unlock()
	go func() {
		select {
		case <-ctx.Done():
			s.Close()
		case <-s.done:
		}
	}()
	return s, nil
}

// Close implements pubsub.PubSub.
func (p *PubSub) Close() error {
	p.mu.Lock()
	if p.closed {
		p.mu.Unlock()
		return nil
	}
	p.closed = true
	var all []*subscription
	for _, subs := range p.topics {
		for s := range subs {
			all = append(all, s)
		}
	}
	p.mu.Unlock()
	for _, s := range all {
		s.Close()
	}
	return nil
}
