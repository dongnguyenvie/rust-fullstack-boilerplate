package middleware

import (
	"log/slog"
	"time"

	"github.com/gin-gonic/gin"

	"api/common/reqctx"
)

// AccessLog writes one line per request; /healthz is skipped.
func AccessLog(log *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		if c.Request.URL.Path == "/healthz" {
			return
		}
		ctx := c.Request.Context()
		status := c.Writer.Status()
		level := slog.LevelInfo
		if status >= 500 {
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
