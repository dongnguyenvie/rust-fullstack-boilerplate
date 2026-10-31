package redis_test

import (
	"testing"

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
