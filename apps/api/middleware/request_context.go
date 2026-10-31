package middleware

import (
	"net"
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"

	"api/common/ids"
	"api/common/reqctx"
)

// HeaderRequestID carries the request id in and out.
const HeaderRequestID = "X-Request-Id"

var validRequestID = regexp.MustCompile(`^[A-Za-z0-9._-]{1,128}$`)

// RequestContext puts the request id (the incoming X-Request-Id when well formed, else a new one)
// and the client (IP read trustProxyHops from the right of X-Forwarded-For, user agent) into the
// request context, and echoes the id in the response.
func RequestContext(trustProxyHops int) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.GetHeader(HeaderRequestID)
		if !validRequestID.MatchString(id) {
			id = ids.New()
		}
		c.Header(HeaderRequestID, id)
		ctx := reqctx.WithRequestID(c.Request.Context(), id)
		ctx = reqctx.WithClient(ctx, reqctx.Client{
			IP:        ClientIP(c.Request.RemoteAddr, c.GetHeader("X-Forwarded-For"), trustProxyHops),
			UserAgent: c.Request.UserAgent(),
		})
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}

// ClientIP is the address hops entries from the right of X-Forwarded-For (hops 0 or no header:
// the socket peer). Never trust more hops than there are proxies.
func ClientIP(remoteAddr, forwardedFor string, hops int) string {
	peer, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		peer = remoteAddr
	}
	if hops <= 0 || forwardedFor == "" {
		return peer
	}
	parts := strings.Split(forwardedFor, ",")
	i := len(parts) - hops
	if i < 0 {
		i = 0
	}
	if ip := strings.TrimSpace(parts[i]); net.ParseIP(ip) != nil {
		return ip
	}
	return peer
}
