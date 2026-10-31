// Package middleware holds the HTTP middlewares: Gin ones for every request (recover, request
// context, access log, CORS) and huma ones per operation (member auth, admin auth, permissions,
// rate limit). Auth takes interfaces that the auth and admin modules implement.
package middleware

import (
	"fmt"
	"log/slog"
	"runtime/debug"

	"github.com/gin-gonic/gin"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/component/observability"
)

// Recover turns a panic into a 500 problem+json and logs the stack.
func Recover(log *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if r := recover(); r != nil {
				err := fmt.Errorf("panic: %v", r)
				log.ErrorContext(c.Request.Context(), "panic", "err", err, "stack", string(debug.Stack()))
				observability.CaptureError(err)
				problem.Write(c, nil, apperror.Internal(err))
			}
		}()
		c.Next()
	}
}
