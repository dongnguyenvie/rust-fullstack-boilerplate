// Package redis is the Redis cache driver (CACHE_DRIVER=redis): one string key per entry under a
// key prefix, expiry by PX, Incr as one Lua script so the window of the first hit is kept.
package redis

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync/atomic"
	"time"

	goredis "github.com/redis/go-redis/v9"

	"api/component/cache"
)

// ErrClosed is returned after Close.
var ErrClosed = errors.New("cache: closed")

// incrScript adds 1 and sets the expiry only when the key has none (a fixed window).
var incrScript = goredis.NewScript(`
local n = redis.call('INCR', KEYS[1])
if tonumber(ARGV[1]) > 0 and redis.call('PTTL', KEYS[1]) < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
return n`)

// Cache is a Redis-backed cache.Cache.
type Cache struct {
	client *goredis.Client
	prefix string
	closed atomic.Bool
}

var _ cache.Cache = (*Cache)(nil)

// New connects to the Redis at url (redis:// or rediss://, the database in the path) and pings it.
// Every key is stored as prefix+key.
func New(ctx context.Context, url, prefix string) (*Cache, error) {
	opts, err := goredis.ParseURL(url)
	if err != nil {
		return nil, fmt.Errorf("cache: redis url: %w", err)
	}
	client := goredis.NewClient(opts)
	if err := client.Ping(ctx).Err(); err != nil {
		_ = client.Close()
		return nil, fmt.Errorf("cache: redis ping: %w", err)
	}
	return &Cache{client: client, prefix: prefix}, nil
}

func (c *Cache) check(ctx context.Context) error {
	if c.closed.Load() {
		return ErrClosed
	}
	return ctx.Err()
}

// ttlMillis rounds a positive ttl up to a whole millisecond (Redis stores milliseconds).
func ttlMillis(ttl time.Duration) time.Duration {
	if ttl <= 0 {
		return 0
	}
	return max(ttl.Round(time.Millisecond), time.Millisecond)
}

// Get implements cache.Cache.
func (c *Cache) Get(ctx context.Context, key string) ([]byte, bool, error) {
	if err := c.check(ctx); err != nil {
		return nil, false, err
	}
	v, err := c.client.Get(ctx, c.prefix+key).Bytes()
	if errors.Is(err, goredis.Nil) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	return v, true, nil
}

// Set implements cache.Cache.
func (c *Cache) Set(ctx context.Context, key string, value []byte, ttl time.Duration) error {
	if err := c.check(ctx); err != nil {
		return err
	}
	return c.client.Set(ctx, c.prefix+key, value, ttlMillis(ttl)).Err()
}

// Delete implements cache.Cache.
func (c *Cache) Delete(ctx context.Context, keys ...string) error {
	if err := c.check(ctx); err != nil {
		return err
	}
	if len(keys) == 0 {
		return nil
	}
	full := make([]string, len(keys))
	for i, k := range keys {
		full[i] = c.prefix + k
	}
	return c.client.Del(ctx, full...).Err()
}

// Incr implements cache.Cache.
func (c *Cache) Incr(ctx context.Context, key string, ttl time.Duration) (int64, error) {
	if err := c.check(ctx); err != nil {
		return 0, err
	}
	n, err := incrScript.Run(ctx, c.client, []string{c.prefix + key}, ttlMillis(ttl).Milliseconds()).Int64()
	if err != nil {
		if strings.Contains(err.Error(), "not an integer") {
			return 0, cache.ErrNotInteger
		}
		return 0, err
	}
	return n, nil
}

// Close closes the connection pool; later calls fail.
func (c *Cache) Close() error {
	if !c.closed.CompareAndSwap(false, true) {
		return nil
	}
	return c.client.Close()
}
