// Package memory is the in-process cache driver (CACHE_DRIVER=memory): a map under a mutex, the
// expiry stored per entry and swept by one janitor goroutine.
package memory

import (
	"context"
	"errors"
	"strconv"
	"sync"
	"time"

	"api/component/cache"
)

// ErrClosed is returned after Close.
var ErrClosed = errors.New("cache: closed")

type entry struct {
	value     []byte
	expiresAt time.Time // zero = no expiry
}

func (e entry) expired(now time.Time) bool {
	return !e.expiresAt.IsZero() && !now.Before(e.expiresAt)
}

// Cache is a concurrency-safe in-memory cache.Cache.
type Cache struct {
	mu      sync.Mutex
	items   map[string]entry
	closed  bool
	stop    chan struct{}
	done    chan struct{}
	nowFunc func() time.Time
}

var _ cache.Cache = (*Cache)(nil)

// New starts a cache whose janitor removes expired entries every sweep interval.
func New(sweep time.Duration) *Cache {
	if sweep <= 0 {
		sweep = time.Minute
	}
	c := &Cache{
		items:   make(map[string]entry),
		stop:    make(chan struct{}),
		done:    make(chan struct{}),
		nowFunc: time.Now,
	}
	go c.janitor(sweep)
	return c
}

func (c *Cache) janitor(every time.Duration) {
	defer close(c.done)
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-c.stop:
			return
		case <-t.C:
			c.sweep()
		}
	}
}

func (c *Cache) sweep() {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.nowFunc()
	for k, e := range c.items {
		if e.expired(now) {
			delete(c.items, k)
		}
	}
}

func (c *Cache) expiry(ttl time.Duration) time.Time {
	if ttl <= 0 {
		return time.Time{}
	}
	return c.nowFunc().Add(ttl)
}

// Get implements cache.Cache.
func (c *Cache) Get(ctx context.Context, key string) ([]byte, bool, error) {
	if err := ctx.Err(); err != nil {
		return nil, false, err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return nil, false, ErrClosed
	}
	e, ok := c.items[key]
	if !ok || e.expired(c.nowFunc()) {
		return nil, false, nil
	}
	return append([]byte(nil), e.value...), true, nil
}

// Set implements cache.Cache.
func (c *Cache) Set(ctx context.Context, key string, value []byte, ttl time.Duration) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return ErrClosed
	}
	c.items[key] = entry{value: append([]byte(nil), value...), expiresAt: c.expiry(ttl)}
	return nil
}

// Delete implements cache.Cache.
func (c *Cache) Delete(ctx context.Context, keys ...string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return ErrClosed
	}
	for _, k := range keys {
		delete(c.items, k)
	}
	return nil
}

// Incr implements cache.Cache.
func (c *Cache) Incr(ctx context.Context, key string, ttl time.Duration) (int64, error) {
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed {
		return 0, ErrClosed
	}
	e, ok := c.items[key]
	if !ok || e.expired(c.nowFunc()) {
		e = entry{value: []byte("0"), expiresAt: c.expiry(ttl)}
	}
	n, err := strconv.ParseInt(string(e.value), 10, 64)
	if err != nil {
		return 0, cache.ErrNotInteger
	}
	n++
	e.value = strconv.AppendInt(nil, n, 10)
	c.items[key] = e
	return n, nil
}

// Close stops the janitor and drops every entry.
func (c *Cache) Close() error {
	c.mu.Lock()
	if c.closed {
		c.mu.Unlock()
		return nil
	}
	c.closed = true
	c.items = nil
	c.mu.Unlock()
	close(c.stop)
	<-c.done
	return nil
}
