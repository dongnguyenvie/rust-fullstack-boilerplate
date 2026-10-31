package memory_test

import (
	"testing"
	"time"

	"api/component/cache"
	"api/component/cache/memory"
	"api/component/ratelimit"
	"api/internal/testutil/contract"
)

func TestCacheContract(t *testing.T) {
	contract.Cache(t, func(t *testing.T) cache.Cache {
		c := memory.New(10 * time.Millisecond)
		t.Cleanup(func() { _ = c.Close() })
		return c
	})
}

func TestLimiterContract(t *testing.T) {
	contract.Limiter(t, func(t *testing.T) ratelimit.Limiter {
		c := memory.New(time.Minute)
		t.Cleanup(func() { _ = c.Close() })
		return ratelimit.NewFixedWindow(c, "rl:")
	})
}

func TestTypedRoundTrip(t *testing.T) {
	c := memory.New(time.Minute)
	defer c.Close()
	type v struct{ A int }
	ty := cache.NewTyped[v](c, "p:")
	if err := ty.Set(t.Context(), "k", v{A: 7}, 0); err != nil {
		t.Fatal(err)
	}
	got, ok, err := ty.Get(t.Context(), "k")
	if err != nil || !ok || got.A != 7 {
		t.Fatalf("%+v %v %v", got, ok, err)
	}
	_ = ty.Delete(t.Context(), "k")
	if _, ok, _ := ty.Get(t.Context(), "k"); ok {
		t.Fatal("deleted")
	}
}
