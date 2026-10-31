package app

import (
	"context"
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
	queueredis "api/component/queue/redis"
	"api/internal/config"
)

const (
	// pubsubBuffer is how many messages a subscriber buffers before it drops (at most once).
	pubsubBuffer = 64
	// queueWorkers is how many jobs one process runs at once, on either queue driver.
	queueWorkers = 4
	// queueBuffer is the ready buffer of the memory queue.
	queueBuffer = 1024
)

// buildDrivers makes the cache, pub/sub and queue picked by CACHE_DRIVER / PUBSUB_DRIVER /
// QUEUE_DRIVER. The redis queue waits for its running jobs at most SHUTDOWN_TIMEOUT_MS; its Close
// gets the queue's share of it (ENG-575).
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
	var q queue.Queue
	switch cfg.QueueDriver {
	case config.DriverRedis:
		if q, err = queueredis.New(ctx, log, queueredis.Options{
			URL:             cfg.Redis.URL,
			KeyPrefix:       cfg.Redis.KeyPrefix,
			Concurrency:     queueWorkers,
			ShutdownTimeout: cfg.ShutdownTimeout(),
		}); err != nil {
			_ = c.Close()
			_ = ps.Close()
			return nil, nil, nil, err
		}
	default:
		q = queuememory.New(log, queueWorkers, queueBuffer)
	}
	return c, ps, q, nil
}

// checkDeploy is the boot guard of ENG-488: workers off with the memory queue refuses to boot,
// and DEPLOY_MODE=single in production logs the one-replica warning.
func checkDeploy(cfg *config.Config, log *slog.Logger, workers bool) error {
	if err := cfg.CheckWorkers(workers); err != nil {
		return err
	}
	if cfg.WarnSingleReplica() {
		log.Warn("DEPLOY_MODE=single in production: run exactly one replica (memory drivers are per process); scale with DEPLOY_MODE=cluster",
			"cache", cfg.CacheDriver, "pubsub", cfg.PubSubDriver, "queue", cfg.QueueDriver)
	}
	return nil
}
