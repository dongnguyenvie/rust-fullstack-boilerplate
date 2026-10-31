package middleware

import (
	"context"
	"math"
	"net/http"
	"strconv"

	"github.com/danielgtaylor/huma/v2"
	"github.com/gin-gonic/gin"

	"api/common/apperror"
	"api/common/apperror/problem"
	"api/common/reqctx"
	"api/component/ratelimit"
)

// RateRule limits one route: Key names the route (e.g. "auth:email-otp"), By picks the caller
// (default: the client IP, or the member when signed in).
type RateRule struct {
	Key  string
	Rule ratelimit.Rule
	By   func(ctx context.Context) string
}

func caller(ctx context.Context) string {
	if m, ok := reqctx.MemberFrom(ctx); ok {
		return "user:" + m.UserID
	}
	if a, ok := reqctx.AdminFrom(ctx); ok {
		return "admin:" + a.AdminID
	}
	return "ip:" + reqctx.ClientFrom(ctx).IP
}

// check counts a hit. A limiter error lets the request through (fail open): a cache outage must
// not take the API down.
func (r RateRule) check(ctx context.Context, l ratelimit.Limiter) (ratelimit.Result, error) {
	by := r.By
	if by == nil {
		by = caller
	}
	return l.Allow(ctx, "rl:"+r.Key+":"+by(ctx), r.Rule)
}

func retryAfter(res ratelimit.Result) string {
	return strconv.Itoa(int(math.Ceil(res.RetryAfter.Seconds())))
}

// RateLimit is the huma middleware of a rule; refused requests get 429 RATE_LIMITED and Retry-After.
func RateLimit(api huma.API, l ratelimit.Limiter, r RateRule) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		res, err := r.check(ctx.Context(), l)
		if err == nil && !res.Allowed {
			ctx.SetHeader("Retry-After", retryAfter(res))
			_ = huma.WriteErr(api, ctx, http.StatusTooManyRequests, "", apperror.RateLimited())
			return
		}
		next(ctx)
	}
}

// GinRateLimit is RateLimit for a Gin route.
func GinRateLimit(l ratelimit.Limiter, r RateRule) gin.HandlerFunc {
	return func(c *gin.Context) {
		res, err := r.check(c.Request.Context(), l)
		if err == nil && !res.Allowed {
			c.Header("Retry-After", retryAfter(res))
			problem.Write(c, nil, apperror.RateLimited())
			return
		}
		c.Next()
	}
}
