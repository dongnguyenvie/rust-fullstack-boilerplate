// Package redis is the Redis pub/sub driver (PUBSUB_DRIVER=redis): PUBLISH, and one SUBSCRIBE
// connection per Subscribe call. Delivery is at most once, as with the memory driver: a
// subscriber whose buffer is full misses messages.
package redis

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	goredis "github.com/redis/go-redis/v9"

	"api/component/pubsub"
)

// ErrClosed is returned after Close.
var ErrClosed = errors.New("pubsub: closed")

// PubSub is a Redis-backed pubsub.PubSub.
type PubSub struct {
	client *goredis.Client
	prefix string
	buffer int

	mu     sync.Mutex
	subs   map[*subscription]struct{}
	closed bool
}

var _ pubsub.PubSub = (*PubSub)(nil)

// New connects to the Redis at url and pings it. Channels are named prefix+topic; subscribers
// buffer up to buffer messages each.
func New(ctx context.Context, url, prefix string, buffer int) (*PubSub, error) {
	opts, err := goredis.ParseURL(url)
	if err != nil {
		return nil, fmt.Errorf("pubsub: redis url: %w", err)
	}
	if buffer <= 0 {
		buffer = 64
	}
	client := goredis.NewClient(opts)
	if err := client.Ping(ctx).Err(); err != nil {
		_ = client.Close()
		return nil, fmt.Errorf("pubsub: redis ping: %w", err)
	}
	return &PubSub{client: client, prefix: prefix, buffer: buffer, subs: make(map[*subscription]struct{})}, nil
}

type subscription struct {
	ps   *PubSub
	rs   *goredis.PubSub
	out  chan pubsub.Message
	stop chan struct{}
	done chan struct{} // closed when the forwarder has exited
	once sync.Once
}

func (s *subscription) C() <-chan pubsub.Message { return s.out }

func (s *subscription) Close() {
	s.once.Do(func() {
		close(s.stop)
		_ = s.rs.Close()
		s.ps.mu.Lock()
		delete(s.ps.subs, s)
		s.ps.mu.Unlock()
	})
	<-s.done
}

// forward moves messages from Redis into out, dropping when out is full, and closes out on exit.
func (s *subscription) forward(ctx context.Context, topic string) {
	defer close(s.done)
	defer close(s.out)
	in := s.rs.Channel()
	for {
		select {
		case <-ctx.Done():
			go s.Close()
			return
		case <-s.stop:
			return
		case m, ok := <-in:
			if !ok {
				return
			}
			msg := pubsub.Message{Topic: topic, Payload: []byte(m.Payload), PublishedAt: time.Now().UTC()}
			select {
			case s.out <- msg:
			default: // buffer full: at-most-once delivery drops it
			}
		}
	}
}

// Publish implements pubsub.PubSub.
func (p *PubSub) Publish(ctx context.Context, topic string, payload []byte) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	p.mu.Lock()
	closed := p.closed
	p.mu.Unlock()
	if closed {
		return ErrClosed
	}
	return p.client.Publish(ctx, p.prefix+topic, payload).Err()
}

// Subscribe implements pubsub.PubSub. It returns once Redis has confirmed the subscription, so a
// message published after it returns is received.
func (p *PubSub) Subscribe(ctx context.Context, topic string) (pubsub.Subscription, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	p.mu.Lock()
	if p.closed {
		p.mu.Unlock()
		return nil, ErrClosed
	}
	p.mu.Unlock()
	rs := p.client.Subscribe(ctx, p.prefix+topic)
	if _, err := rs.Receive(ctx); err != nil {
		_ = rs.Close()
		return nil, err
	}
	s := &subscription{
		ps: p, rs: rs, out: make(chan pubsub.Message, p.buffer),
		stop: make(chan struct{}), done: make(chan struct{}),
	}
	p.mu.Lock()
	if p.closed {
		p.mu.Unlock()
		_ = rs.Close()
		return nil, ErrClosed
	}
	p.subs[s] = struct{}{}
	p.mu.Unlock()
	go s.forward(ctx, topic)
	return s, nil
}

// Close ends every subscription and closes the connection pool.
func (p *PubSub) Close() error {
	p.mu.Lock()
	if p.closed {
		p.mu.Unlock()
		return nil
	}
	p.closed = true
	all := make([]*subscription, 0, len(p.subs))
	for s := range p.subs {
		all = append(all, s)
	}
	p.mu.Unlock()
	for _, s := range all {
		s.Close()
	}
	return p.client.Close()
}
