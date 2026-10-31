package middleware

import (
	"net/http"
	"slices"
	"strings"

	"github.com/gin-gonic/gin"
)

// allowedRequestHeaders are the request headers a browser or mobile client may send on API calls:
// the auth and content headers, Accept-Language, the request id, and the device headers the web
// and mobile clients attach to every call (apps/web/app/core/session/device.ts,
// apps/mobile/src/core/session/device.ts).
const allowedRequestHeaders = "Authorization, Content-Type, Accept, Accept-Language, " +
	HeaderRequestID + ", X-Device-Id, X-Platform, X-App-Version"

// CORS allows the origins of CORS_ALLOWED_ORIGINS (exact match) with credentials, and answers
// preflight requests.
func CORS(allowed []string) gin.HandlerFunc {
	origins := make([]string, 0, len(allowed))
	for _, o := range allowed {
		if o = strings.TrimRight(strings.TrimSpace(o), "/"); o != "" {
			origins = append(origins, o)
		}
	}
	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if origin == "" || !slices.Contains(origins, origin) {
			c.Next()
			return
		}
		h := c.Writer.Header()
		h.Set("Access-Control-Allow-Origin", origin)
		h.Set("Access-Control-Allow-Credentials", "true")
		h.Add("Vary", "Origin")
		h.Set("Access-Control-Expose-Headers", HeaderRequestID+", Retry-After")
		if c.Request.Method == http.MethodOptions && c.GetHeader("Access-Control-Request-Method") != "" {
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			h.Set("Access-Control-Allow-Headers", allowedRequestHeaders)
			h.Set("Access-Control-Max-Age", "600")
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}
