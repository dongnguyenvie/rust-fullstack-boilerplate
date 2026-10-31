// Package cache is a key-value cache with expiry. Implementations live in sub-packages (memory/;
// redis/ later, picked by CACHE_DRIVER) and behave the same: values are copied in and out, a
// zero ttl means no expiry, every call honours ctx.
package cache

import (
	"context"
	"encoding/json"
	"errors"
	"time"
)

// ErrNotInteger is returned by Incr on a key whose value is not an integer.
var ErrNotInteger = errors.New("cache: value is not an integer")

// Cache stores bytes by key.
type Cache interface {
	// Get returns the value and true, or nil and false when the key is missing or expired.
	Get(ctx context.Context, key string) ([]byte, bool, error)
	// Set stores value under key; ttl 0 keeps it until deleted.
	Set(ctx context.Context, key string, value []byte, ttl time.Duration) error
	// Delete removes the keys; missing keys are ignored.
	Delete(ctx context.Context, keys ...string) error
	// Incr adds 1 to the integer at key and returns the new value. A missing key starts at 0 and
	// gets ttl (0 = none); an existing key keeps its expiry (a fixed window).
	Incr(ctx context.Context, key string, ttl time.Duration) (int64, error)
	// Close releases the cache; later calls fail.
	Close() error
}

// Typed stores values of T as JSON under a key prefix.
type Typed[T any] struct {
	c      Cache
	prefix string
}

// NewTyped returns a typed view of c whose keys start with prefix.
func NewTyped[T any](c Cache, prefix string) Typed[T] {
	return Typed[T]{c: c, prefix: prefix}
}

// Get decodes the value at key.
func (t Typed[T]) Get(ctx context.Context, key string) (T, bool, error) {
	var v T
	raw, ok, err := t.c.Get(ctx, t.prefix+key)
	if err != nil || !ok {
		return v, false, err
	}
	if err := json.Unmarshal(raw, &v); err != nil {
		return v, false, err
	}
	return v, true, nil
}

// Set encodes v under key.
func (t Typed[T]) Set(ctx context.Context, key string, v T, ttl time.Duration) error {
	raw, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return t.c.Set(ctx, t.prefix+key, raw, ttl)
}

// Delete removes key.
func (t Typed[T]) Delete(ctx context.Context, key string) error {
	return t.c.Delete(ctx, t.prefix+key)
}
