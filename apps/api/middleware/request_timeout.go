package middleware

import (
	"context"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// RequestTimeout gives the request ctx a deadline of d (REQUEST_TIMEOUT_MS, ENG-575), so every
// database call, provider call and enqueue of an operation is bounded. Paths under one of skip
// (the realtime socket and the provider webhooks) keep the server's ctx. An operation that fails
// past the deadline answers 503 TEMPORARILY_UNAVAILABLE (common/apperror/problem). d <= 0 sets no
// deadline.
func RequestTimeout(d time.Duration, skip ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if d <= 0 || skipped(c.Request.URL.Path, skip) {
			c.Next()
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), d)
		defer cancel()
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}

// skipped reports a path equal to one of prefixes or below it.
func skipped(path string, prefixes []string) bool {
	for _, p := range prefixes {
		p = strings.TrimSuffix(p, "/")
		if path == p || strings.HasPrefix(path, p+"/") {
			return true
		}
	}
	return false
}
