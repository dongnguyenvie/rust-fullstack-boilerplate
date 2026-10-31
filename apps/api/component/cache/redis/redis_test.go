package redis_test

import (
	"sync"
	"testing"
	"time"

	"api/component/cache"
	"api/component/cache/redis"
	"api/component/ratelimit"
	"api/internal/testutil/contract"
)

func newCache(t *testing.T) cache.Cache {
	t.Helper()
	c, err := redis.New(t.Context(), contract.RedisURL(t), contract.RedisPrefix())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = c.Close() })
	return c
}

func TestCacheContract(t *testing.T) { contract.Cache(t, newCache) }

func TestLimiterContract(t *testing.T) {
	contract.Limiter(t, func(t *testing.T) ratelimit.Limiter {
		return ratelimit.NewFixedWindow(newCache(t), "rl:")
	})
}

// Two processes on one Redis share counters and values (rate limits, OTP challenges, ENG-569).
func TestSharedAcrossProcesses(t *testing.T) {
	url, prefix := contract.RedisURL(t), contract.RedisPrefix()
	a, err := redis.New(t.Context(), url, prefix)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = a.Close() })
	b, err := redis.New(t.Context(), url, prefix)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = b.Close() })
	if err := a.Set(t.Context(), "otp:challenge", []byte("x"), time.Minute); err != nil {
		t.Fatal(err)
	}
	if v, ok, err := b.Get(t.Context(), "otp:challenge"); err != nil || !ok || string(v) != "x" {
		t.Fatalf("%q %v %v", v, ok, err)
	}
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() { _, _ = a.Incr(t.Context(), "n", time.Minute) })
		wg.Go(func() { _, _ = b.Incr(t.Context(), "n", time.Minute) })
	}
	wg.Wait()
	if n, err := a.Incr(t.Context(), "n", time.Minute); err != nil || n != 101 {
		t.Fatalf("shared counter %d %v", n, err)
	}
}
