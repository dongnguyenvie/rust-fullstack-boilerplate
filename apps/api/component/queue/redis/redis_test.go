package redis_test

import (
	"io"
	"log/slog"
	"testing"
	"time"

	"api/component/queue"
	"api/component/queue/redis"
	"api/internal/testutil/contract"
)

func TestQueueContract(t *testing.T) {
	contract.QueueWithResolution(t, func(t *testing.T) queue.Queue {
		q, err := redis.New(t.Context(), slog.New(slog.NewTextHandler(io.Discard, nil)), redis.Options{
			URL:             contract.RedisURL(t),
			KeyPrefix:       contract.RedisPrefix(),
			Concurrency:     2,
			ShutdownTimeout: 3 * time.Second,
			PollInterval:    50 * time.Millisecond,
		})
		if err != nil {
			t.Fatal(err)
		}
		return q
	}, time.Second) // asynq keeps delays in whole seconds
}
