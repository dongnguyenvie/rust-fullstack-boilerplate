package app

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"api/component/cache"
	cachememory "api/component/cache/memory"
	cacheredis "api/component/cache/redis"
	"api/component/pubsub"
	pubsubmemory "api/component/pubsub/memory"
	pubsubredis "api/component/pubsub/redis"
	"api/component/queue"
	queuememory "api/component/queue/memory"
	"api/internal/config"
)

// pubsubBuffer is how many messages a subscriber buffers before it drops (at most once).
const pubsubBuffer = 64

// buildDrivers makes the cache, pub/sub and queue picked by CACHE_DRIVER / PUBSUB_DRIVER /
// QUEUE_DRIVER; the queue is memory only until its Redis driver exists.
func buildDrivers(ctx context.Context, cfg *config.Config, log *slog.Logger) (cache.Cache, pubsub.PubSub, queue.Queue, error) {
	var (
		c   cache.Cache
		ps  pubsub.PubSub
		err error
	)
	switch cfg.CacheDriver {
	case config.DriverRedis:
		if c, err = cacheredis.New(ctx, cfg.Redis.URL, cfg.Redis.KeyPrefix); err != nil {
			return nil, nil, nil, err
		}
	default:
		c = cachememory.New(time.Minute)
	}
	switch cfg.PubSubDriver {
	case config.DriverRedis:
		if ps, err = pubsubredis.New(ctx, cfg.Redis.URL, cfg.Redis.KeyPrefix, pubsubBuffer); err != nil {
			_ = c.Close()
			return nil, nil, nil, err
		}
	default:
		ps = pubsubmemory.New(pubsubBuffer)
	}
	if cfg.QueueDriver != config.DriverMemory {
		_ = c.Close()
		_ = ps.Close()
		return nil, nil, nil, fmt.Errorf("QUEUE_DRIVER=%q is not implemented", cfg.QueueDriver)
	}
	return c, ps, queuememory.New(log, 4, 1024), nil
}
