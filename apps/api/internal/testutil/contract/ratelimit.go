package contract

import (
	"context"
	"testing"
	"time"

	"api/component/ratelimit"
)

// Limiter runs the ratelimit.Limiter suite against a fresh limiter from newLimiter.
func Limiter(t *testing.T, newLimiter func(t *testing.T) ratelimit.Limiter) {
	ctx := context.Background()
	t.Run("allows up to the limit then refuses with retry after", func(t *testing.T) {
		l := newLimiter(t)
		rule := ratelimit.Rule{Limit: 3, Window: time.Minute}
		for i := 2; i >= 0; i-- {
			r, err := l.Allow(ctx, "k", rule)
			if err != nil || !r.Allowed || r.Remaining != i {
				t.Fatalf("hit: %+v err=%v want remaining %d", r, err, i)
			}
		}
		r, _ := l.Allow(ctx, "k", rule)
		if r.Allowed || r.RetryAfter <= 0 || r.RetryAfter > time.Minute {
			t.Fatalf("4th hit: %+v", r)
		}
	})
	t.Run("keys are independent", func(t *testing.T) {
		l := newLimiter(t)
		rule := ratelimit.Rule{Limit: 1, Window: time.Minute}
		_, _ = l.Allow(ctx, "a", rule)
		if r, _ := l.Allow(ctx, "b", rule); !r.Allowed {
			t.Fatal("another key must have its own counter")
		}
	})
	t.Run("a new window resets", func(t *testing.T) {
		l := newLimiter(t)
		rule := ratelimit.Rule{Limit: 1, Window: 100 * time.Millisecond}
		_, _ = l.Allow(ctx, "k", rule)
		time.Sleep(210 * time.Millisecond)
		if r, _ := l.Allow(ctx, "k", rule); !r.Allowed {
			t.Fatal("the window passed, the hit must be allowed")
		}
	})
	t.Run("a rule without limit allows", func(t *testing.T) {
		l := newLimiter(t)
		for range 5 {
			if r, _ := l.Allow(ctx, "k", ratelimit.Rule{}); !r.Allowed {
				t.Fatal("empty rule must allow")
			}
		}
	})
	t.Run("concurrent hits never exceed the limit", func(t *testing.T) {
		l := newLimiter(t)
		rule := ratelimit.Rule{Limit: 10, Window: time.Hour}
		res := make(chan bool, 40)
		for range 40 {
			go func() { r, _ := l.Allow(ctx, "k", rule); res <- r.Allowed }()
		}
		allowed := 0
		for range 40 {
			if <-res {
				allowed++
			}
		}
		if allowed != 10 {
			t.Fatalf("%d allowed, want 10", allowed)
		}
	})
	t.Run("cancelled ctx", func(t *testing.T) {
		l := newLimiter(t)
		cctx, cancel := context.WithCancel(ctx)
		cancel()
		if _, err := l.Allow(cctx, "k", ratelimit.Rule{Limit: 1, Window: time.Minute}); err == nil {
			t.Fatal("Allow must honour ctx")
		}
	})
}
