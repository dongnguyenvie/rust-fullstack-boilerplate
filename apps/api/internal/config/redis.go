package config

import "fmt"

// Redis is the shared Redis of the redis drivers (CACHE_DRIVER / PUBSUB_DRIVER / QUEUE_DRIVER); the
// queue keeps its asynq keys in the same database (ENG-569).
type Redis struct {
	// URL is redis:// or rediss:// with the database in the path; required when any driver is redis.
	URL string `env:"REDIS_URL"`
	// KeyPrefix starts every key and pub/sub channel, the queue's schedule keys and its asynq queue
	// name, so apps can share one Redis. Blank = none.
	KeyPrefix string `env:"REDIS_KEY_PREFIX" envDefault:"app:"`
}

// UsesRedis reports whether any component driver is redis.
func (c *Config) UsesRedis() bool {
	return c.CacheDriver == DriverRedis || c.PubSubDriver == DriverRedis || c.QueueDriver == DriverRedis
}

// validateRedis refuses a redis driver without REDIS_URL (ENG-74).
func (c *Config) validateRedis() []error {
	if c.UsesRedis() && c.Redis.URL == "" {
		return []error{fmt.Errorf("config: REDIS_URL is required when a driver is %q", DriverRedis)}
	}
	return nil
}
