// Package http is the REST surface of the admin module: staff sign-in, accounts, the audit log,
// the metrics dashboard and the member console, all under /v1/admin.
package http

import (
	"context"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

// Tags of the module's operations (staff operations: admin-<area>).
const (
	tagAuth     = "admin-auth"
	tagAccounts = "admin-accounts"
	tagAudit    = "admin-audit"
	tagMetrics  = "admin-metrics"
	tagUsers    = "admin-users"
)

// Handler holds the use cases the operations call.
type Handler struct {
	Auth     *biz.Auth
	Accounts *biz.Accounts
	Audit    *biz.AuditLog
	Metrics  *biz.Metrics
	Users    *biz.Users
	Guards   *middleware.Guards
	Limiter  ratelimit.Limiter
}

// OK is the body of a command that returns nothing.
type OK struct {
	OK bool `json:"ok"`
}

type output[T any] struct{ Body T }

func ok() *output[OK] { return &output[OK]{Body: OK{OK: true}} }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func admin(ctx context.Context) (reqctx.Admin, error) {
	a, found := reqctx.AdminFrom(ctx)
	if !found {
		return reqctx.Admin{}, apperror.Unauthenticated("admin sign-in required")
	}
	return a, nil
}

// permit guards an operation: a valid admin token, a role granting every perm.
func (h *Handler) permit(api huma.API, perms ...enum.PermissionKey) huma.Middlewares {
	return huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, perms...)}
}

// limit is the public rate limit of a sign-in step, per client IP.
func (h *Handler) limit(api huma.API, key string, n int) huma.Middlewares {
	return huma.Middlewares{middleware.RateLimit(api, h.Limiter, middleware.RateRule{
		Key: "admin:" + key, Rule: ratelimit.Rule{Limit: n, Window: time.Minute},
		By: func(ctx context.Context) string { return reqctx.ClientFrom(ctx).IP },
	})}
}

// signedIn authenticates like AdminAuth but also lets an admin on a temporary password through
// (ADM-20): only me, sign-out and change-password use it.
func (h *Handler) signedIn(api huma.API) huma.Middlewares {
	return huma.Middlewares{func(ctx huma.Context, next func(huma.Context)) {
		header := ctx.Header("Authorization")
		const prefix = "bearer "
		fail := func(err error) {
			e := apperror.From(err)
			_ = huma.WriteErr(api, ctx, e.Status, e.Message, e)
		}
		if len(header) <= len(prefix) || !strings.EqualFold(header[:len(prefix)], prefix) {
			fail(apperror.Unauthenticated("missing bearer token"))
			return
		}
		a, err := h.Auth.ValidateAdminTokenAllowTemporary(ctx.Context(), strings.TrimSpace(header[len(prefix):]))
		if err != nil {
			fail(err)
			return
		}
		next(huma.WithContext(ctx, reqctx.WithAdmin(ctx.Context(), a)))
	}}
}

// Register adds every admin operation to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerAuth(api)
	h.registerAccounts(api)
	h.registerConsole(api)

	// gen:operations
}
