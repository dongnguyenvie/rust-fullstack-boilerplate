package middleware

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"api/common/reqctx"
)

// AccessLog writes one line per request; the /healthz and /readyz probes are skipped. A 503 (a
// request past its deadline, ENG-575, or a dependency down) is a WARN, any other 5xx an ERROR.
func AccessLog(log *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		if p := c.Request.URL.Path; p == "/healthz" || p == "/readyz" {
			return
		}
		ctx := c.Request.Context()
		status := c.Writer.Status()
		level := slog.LevelInfo
		switch {
		case status == http.StatusServiceUnavailable:
			level = slog.LevelWarn
		case status >= 500:
			level = slog.LevelError
		}
		log.LogAttrs(ctx, level, "request",
			slog.String("method", c.Request.Method),
			slog.String("path", c.FullPath()),
			slog.Int("status", status),
			slog.Duration("duration", time.Since(start)),
			slog.String("requestId", reqctx.RequestID(ctx)),
			slog.String("ip", reqctx.ClientFrom(ctx).IP),
		)
	}
}
