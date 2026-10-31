package contract

import (
	"context"
	"testing"
	"time"

	"api/component/pubsub"
)

func recv(t *testing.T, s pubsub.Subscription) (pubsub.Message, bool) {
	t.Helper()
	select {
	case m, ok := <-s.C():
		return m, ok
	case <-time.After(time.Second):
		t.Fatal("timed out waiting for a message")
		return pubsub.Message{}, false
	}
}

// PubSub runs the pubsub.PubSub suite against a fresh pub/sub from newPS.
func PubSub(t *testing.T, newPS func(t *testing.T) pubsub.PubSub) {
	ctx := context.Background()
	t.Run("fan out to every subscriber of the topic", func(t *testing.T) {
		ps := newPS(t)
		a, _ := ps.Subscribe(ctx, "t")
		b, _ := ps.Subscribe(ctx, "t")
		other, _ := ps.Subscribe(ctx, "other")
		if err := ps.Publish(ctx, "t", []byte("x")); err != nil {
			t.Fatal(err)
		}
		for _, s := range []pubsub.Subscription{a, b} {
			m, _ := recv(t, s)
			if string(m.Payload) != "x" || m.Topic != "t" || m.PublishedAt.IsZero() {
				t.Fatalf("bad message %+v", m)
			}
		}
		select {
		case m := <-other.C():
			t.Fatalf("other topic got %+v", m)
		case <-time.After(30 * time.Millisecond):
		}
	})
	t.Run("order is kept", func(t *testing.T) {
		ps := newPS(t)
		s, _ := ps.Subscribe(ctx, "t")
		for _, p := range []string{"1", "2", "3"} {
			_ = ps.Publish(ctx, "t", []byte(p))
		}
		for _, want := range []string{"1", "2", "3"} {
			if m, _ := recv(t, s); string(m.Payload) != want {
				t.Fatalf("got %s want %s", m.Payload, want)
			}
		}
	})
	t.Run("payload is copied", func(t *testing.T) {
		ps := newPS(t)
		s, _ := ps.Subscribe(ctx, "t")
		p := []byte("abc")
		_ = ps.Publish(ctx, "t", p)
		p[0] = 'z'
		if m, _ := recv(t, s); string(m.Payload) != "abc" {
			t.Fatalf("publisher mutation leaked: %s", m.Payload)
		}
	})
	t.Run("close ends a subscription", func(t *testing.T) {
		ps := newPS(t)
		s, _ := ps.Subscribe(ctx, "t")
		s.Close()
		s.Close() // idempotent
		if _, ok := recv(t, s); ok {
			t.Fatal("channel must be closed")
		}
		if err := ps.Publish(ctx, "t", []byte("x")); err != nil {
			t.Fatalf("publish after the last subscriber left: %v", err)
		}
	})
	t.Run("ctx done ends a subscription", func(t *testing.T) {
		ps := newPS(t)
		cctx, cancel := context.WithCancel(ctx)
		s, _ := ps.Subscribe(cctx, "t")
		cancel()
		if _, ok := recv(t, s); ok {
			t.Fatal("channel must be closed when ctx is done")
		}
	})
	t.Run("slow subscriber never blocks the publisher", func(t *testing.T) {
		ps := newPS(t)
		_, _ = ps.Subscribe(ctx, "t") // never read
		done := make(chan struct{})
		go func() {
			for range 10000 {
				_ = ps.Publish(ctx, "t", []byte("x"))
			}
			close(done)
		}()
		select {
		case <-done:
		case <-time.After(5 * time.Second):
			t.Fatal("Publish blocked on a full subscriber")
		}
	})
	t.Run("cancelled ctx", func(t *testing.T) {
		ps := newPS(t)
		cctx, cancel := context.WithCancel(ctx)
		cancel()
		if err := ps.Publish(cctx, "t", nil); err == nil {
			t.Fatal("Publish must honour ctx")
		}
		if _, err := ps.Subscribe(cctx, "t"); err == nil {
			t.Fatal("Subscribe must honour ctx")
		}
	})
	t.Run("close closes subscriptions and later calls fail", func(t *testing.T) {
		ps := newPS(t)
		s, _ := ps.Subscribe(ctx, "t")
		if err := ps.Close(); err != nil {
			t.Fatal(err)
		}
		if err := ps.Close(); err != nil {
			t.Fatalf("second Close: %v", err)
		}
		if _, ok := recv(t, s); ok {
			t.Fatal("subscription must be closed")
		}
		if err := ps.Publish(ctx, "t", nil); err == nil {
			t.Fatal("Publish after Close must fail")
		}
		if _, err := ps.Subscribe(ctx, "t"); err == nil {
			t.Fatal("Subscribe after Close must fail")
		}
	})
	t.Run("concurrent publish and subscribe", func(t *testing.T) {
		ps := newPS(t)
		done := make(chan struct{})
		for range 8 {
			go func() {
				for range 200 {
					s, err := ps.Subscribe(ctx, "t")
					if err == nil {
						_ = ps.Publish(ctx, "t", []byte("x"))
						s.Close()
					}
				}
				done <- struct{}{}
			}()
		}
		for range 8 {
			<-done
		}
	})
}
