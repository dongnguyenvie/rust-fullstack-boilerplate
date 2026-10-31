// Package ratelimit is a fixed-window limiter on cache.Incr, so it works on every cache driver
// (shared across processes once the cache is).
package ratelimit

import (
	"context"
	"strconv"
	"time"

	"api/component/cache"
)

// Rule is a limit of Limit hits per Window.
type Rule struct {
	Limit  int
	Window time.Duration
}

// Result is the outcome of one hit.
type Result struct {
	Allowed   bool
	Remaining int
	// RetryAfter is the time left in the window when refused.
	RetryAfter time.Duration
}

// Limiter counts hits per key.
type Limiter interface {
	Allow(ctx context.Context, key string, rule Rule) (Result, error)
}

// FixedWindow counts hits in windows aligned to the epoch.
type FixedWindow struct {
	cache  cache.Cache
	prefix string
	now    func() time.Time
}

var _ Limiter = (*FixedWindow)(nil)

// NewFixedWindow returns a limiter whose cache keys start with prefix.
func NewFixedWindow(c cache.Cache, prefix string) *FixedWindow {
	return &FixedWindow{cache: c, prefix: prefix, now: time.Now}
}

// Allow records one hit on key and reports whether it is within rule.
func (l *FixedWindow) Allow(ctx context.Context, key string, rule Rule) (Result, error) {
	if rule.Limit <= 0 || rule.Window <= 0 {
		return Result{Allowed: true}, nil
	}
	now := l.now()
	start := now.Truncate(rule.Window)
	end := start.Add(rule.Window)
	n, err := l.cache.Incr(ctx, l.prefix+key+":"+strconv.FormatInt(start.Unix(), 10), end.Sub(now))
	if err != nil {
		return Result{}, err
	}
	if int(n) > rule.Limit {
		return Result{Allowed: false, RetryAfter: end.Sub(now)}, nil
	}
	return Result{Allowed: true, Remaining: rule.Limit - int(n)}, nil
}
