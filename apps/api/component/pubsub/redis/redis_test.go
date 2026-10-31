package redis_test

import (
	"testing"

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
