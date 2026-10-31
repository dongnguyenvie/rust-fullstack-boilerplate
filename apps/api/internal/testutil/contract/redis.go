package contract

import (
	"fmt"
	"os"
	"sync/atomic"
	"testing"
)

var redisPrefixSeq atomic.Int64

// RedisURL returns REDIS_URL for a driver test that needs a Redis, or skips the test when it is
// unset. Point it at a throwaway Redis: the suites write keys, but only under RedisPrefix.
func RedisURL(t *testing.T) string {
	t.Helper()
	url := os.Getenv("REDIS_URL")
	if url == "" {
		t.Skip("REDIS_URL not set: Redis driver contract skipped")
	}
	return url
}

// RedisPrefix is a key prefix no other call has used in this process, so each suite instance
// starts on empty keys.
func RedisPrefix() string {
	return fmt.Sprintf("contract:%d:%d:", os.Getpid(), redisPrefixSeq.Add(1))
}
