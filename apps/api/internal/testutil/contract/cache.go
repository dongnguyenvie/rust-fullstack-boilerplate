// Package contract holds the shared behaviour suites of the component interfaces: each driver's
// test calls the suite of its interface, so every implementation is held to the same rules.
package contract

import (
	"context"
	"testing"
	"time"

	"api/component/cache"
)

// Cache runs the cache.Cache suite against a fresh cache from newCache.
func Cache(t *testing.T, newCache func(t *testing.T) cache.Cache) {
	ctx := context.Background()
	t.Run("set and get", func(t *testing.T) {
		c := newCache(t)
		if _, ok, err := c.Get(ctx, "missing"); err != nil || ok {
			t.Fatalf("missing key: ok=%v err=%v", ok, err)
		}
		if err := c.Set(ctx, "k", []byte("v"), 0); err != nil {
			t.Fatal(err)
		}
		v, ok, err := c.Get(ctx, "k")
		if err != nil || !ok || string(v) != "v" {
			t.Fatalf("got %q ok=%v err=%v", v, ok, err)
		}
	})
	t.Run("ttl expiry", func(t *testing.T) {
		c := newCache(t)
		_ = c.Set(ctx, "k", []byte("v"), 40*time.Millisecond)
		if _, ok, _ := c.Get(ctx, "k"); !ok {
			t.Fatal("key must exist before its ttl")
		}
		time.Sleep(80 * time.Millisecond)
		if _, ok, _ := c.Get(ctx, "k"); ok {
			t.Fatal("key must be gone after its ttl")
		}
	})
	t.Run("zero ttl never expires", func(t *testing.T) {
		c := newCache(t)
		_ = c.Set(ctx, "k", []byte("v"), 0)
		time.Sleep(60 * time.Millisecond)
		if _, ok, _ := c.Get(ctx, "k"); !ok {
			t.Fatal("zero ttl must keep the key")
		}
	})
	t.Run("overwrite after expiry keeps the new value", func(t *testing.T) {
		c := newCache(t)
		_ = c.Set(ctx, "k", []byte("old"), 30*time.Millisecond)
		time.Sleep(60 * time.Millisecond)
		_ = c.Set(ctx, "k", []byte("new"), 0)
		time.Sleep(60 * time.Millisecond)
		v, ok, _ := c.Get(ctx, "k")
		if !ok || string(v) != "new" {
			t.Fatalf("the old expiry must not remove the new value: %q ok=%v", v, ok)
		}
	})
	t.Run("overwrite replaces ttl", func(t *testing.T) {
		c := newCache(t)
		_ = c.Set(ctx, "k", []byte("a"), time.Hour)
		_ = c.Set(ctx, "k", []byte("b"), 30*time.Millisecond)
		time.Sleep(70 * time.Millisecond)
		if _, ok, _ := c.Get(ctx, "k"); ok {
			t.Fatal("second Set must replace the ttl")
		}
	})
	t.Run("delete", func(t *testing.T) {
		c := newCache(t)
		_ = c.Set(ctx, "a", []byte("1"), 0)
		_ = c.Set(ctx, "b", []byte("2"), 0)
		if err := c.Delete(ctx, "a", "b", "never-existed"); err != nil {
			t.Fatal(err)
		}
		for _, k := range []string{"a", "b"} {
			if _, ok, _ := c.Get(ctx, k); ok {
				t.Fatalf("%s must be deleted", k)
			}
		}
	})
	t.Run("incr", func(t *testing.T) {
		c := newCache(t)
		for want := int64(1); want <= 3; want++ {
			n, err := c.Incr(ctx, "n", time.Hour)
			if err != nil || n != want {
				t.Fatalf("incr: got %d err=%v want %d", n, err, want)
			}
		}
	})
	t.Run("incr keeps the window of the first hit", func(t *testing.T) {
		c := newCache(t)
		_, _ = c.Incr(ctx, "n", 80*time.Millisecond)
		time.Sleep(40 * time.Millisecond)
		_, _ = c.Incr(ctx, "n", 80*time.Millisecond)
		time.Sleep(60 * time.Millisecond)
		n, _ := c.Incr(ctx, "n", 80*time.Millisecond)
		if n != 1 {
			t.Fatalf("a hit after the first window must restart at 1, got %d", n)
		}
	})
	t.Run("incr on a non integer", func(t *testing.T) {
		c := newCache(t)
		_ = c.Set(ctx, "s", []byte("abc"), 0)
		if _, err := c.Incr(ctx, "s", 0); err == nil {
			t.Fatal("incr on text must fail")
		}
	})
	t.Run("values are copied in and out", func(t *testing.T) {
		c := newCache(t)
		in := []byte("hello")
		_ = c.Set(ctx, "k", in, 0)
		in[0] = 'J'
		out, _, _ := c.Get(ctx, "k")
		if string(out) != "hello" {
			t.Fatalf("caller mutation of the input leaked into the cache: %q", out)
		}
		out[0] = 'X'
		again, _, _ := c.Get(ctx, "k")
		if string(again) != "hello" {
			t.Fatalf("caller mutation of the output leaked into the cache: %q", again)
		}
	})
	t.Run("cancelled ctx", func(t *testing.T) {
		c := newCache(t)
		cctx, cancel := context.WithCancel(ctx)
		cancel()
		if err := c.Set(cctx, "k", []byte("v"), 0); err == nil {
			t.Fatal("Set must honour a cancelled ctx")
		}
		if _, _, err := c.Get(cctx, "k"); err == nil {
			t.Fatal("Get must honour a cancelled ctx")
		}
		if _, err := c.Incr(cctx, "k", 0); err == nil {
			t.Fatal("Incr must honour a cancelled ctx")
		}
		if err := c.Delete(cctx, "k"); err == nil {
			t.Fatal("Delete must honour a cancelled ctx")
		}
	})
	t.Run("closed", func(t *testing.T) {
		c := newCache(t)
		if err := c.Close(); err != nil {
			t.Fatal(err)
		}
		if err := c.Close(); err != nil {
			t.Fatalf("second Close: %v", err)
		}
		if err := c.Set(ctx, "k", []byte("v"), 0); err == nil {
			t.Fatal("Set after Close must fail")
		}
	})
	t.Run("concurrent incr", func(t *testing.T) {
		c := newCache(t)
		const n = 50
		done := make(chan struct{})
		for range n {
			go func() {
				_, _ = c.Incr(ctx, "n", time.Hour)
				done <- struct{}{}
			}()
		}
		for range n {
			<-done
		}
		got, _ := c.Incr(ctx, "n", time.Hour)
		if got != n+1 {
			t.Fatalf("lost increments: %d", got)
		}
	})
}
