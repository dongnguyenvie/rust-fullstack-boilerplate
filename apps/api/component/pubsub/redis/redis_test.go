package redis_test

import (
	"testing"
	"time"

	"api/component/pubsub"
	"api/component/pubsub/redis"
	"api/internal/testutil/contract"
)

func TestPubSubContract(t *testing.T) {
	contract.PubSub(t, func(t *testing.T) pubsub.PubSub {
		ps, err := redis.New(t.Context(), contract.RedisURL(t), contract.RedisPrefix(), 64)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = ps.Close() })
		return ps
	})
}

// ENG-36: a message published by one process reaches a subscriber of another (two replicas on one
// Redis and prefix), which is how realtime crosses replicas.
func TestFanOutAcrossProcesses(t *testing.T) {
	url, prefix := contract.RedisURL(t), contract.RedisPrefix()
	a, err := redis.New(t.Context(), url, prefix, 64)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = a.Close() })
	b, err := redis.New(t.Context(), url, prefix, 64)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = b.Close() })
	sub, err := b.Subscribe(t.Context(), "user:42")
	if err != nil {
		t.Fatal(err)
	}
	defer sub.Close()
	other, err := redis.New(t.Context(), url, contract.RedisPrefix(), 64)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = other.Close() })
	deadline := time.After(5 * time.Second)
	tick := time.NewTicker(50 * time.Millisecond) // the subscription is live once a message lands
	defer tick.Stop()
	for {
		select {
		case <-tick.C:
			if err := other.Publish(t.Context(), "user:42", []byte("other app")); err != nil {
				t.Fatal(err)
			}
			if err := a.Publish(t.Context(), "user:42", []byte("hello")); err != nil {
				t.Fatal(err)
			}
		case m := <-sub.C():
			if string(m.Payload) != "hello" {
				t.Fatalf("a message of another prefix crossed over: %q", m.Payload)
			}
			return
		case <-deadline:
			t.Fatal("no message across processes")
		}
	}
}
