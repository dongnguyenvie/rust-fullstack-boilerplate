// Package http is the REST surface of the admin module, one file per operation (ENG-355): staff
// sign-in, accounts, the audit log, the metrics dashboard and the member console, all under
// /v1/admin.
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

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store   biz.Store
	Deps    biz.Deps
	Guards  *middleware.Guards
	Limiter ratelimit.Limiter
}

// Register adds every admin operation to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerAdminSignIn(api)
	h.registerAdminVerifyTotp(api)
	h.registerAdminSetupTotp(api)
	h.registerAdminConfirmTotp(api)
	h.registerAdminRefresh(api)
	h.registerAdminSignOut(api)
	h.registerAdminChangePassword(api)
	h.registerAdminMe(api)
	h.registerAdminAccounts(api)
	h.registerAdminCreateAccount(api)
	h.registerAdminSetAccountRole(api)
	h.registerAdminDisableAccount(api)
	h.registerAdminEnableAccount(api)
	h.registerAdminResetTotp(api)
	h.registerAdminAuditLog(api)
	h.registerAdminMetrics(api)
	h.registerAdminUsers(api)
	h.registerAdminUser(api)
	// gen:operations
}

// staff is the signed-in admin of the request (set by the admin guards), or UNAUTHENTICATED.
func staff(ctx context.Context) (reqctx.Admin, error) {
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
	validate := biz.NewValidateToken(h.Store, h.Deps)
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
		a, err := validate.ValidateAdminTokenAllowTemporary(ctx.Context(), strings.TrimSpace(header[len(prefix):]))
		if err != nil {
			fail(err)
			return
		}
		next(huma.WithContext(ctx, reqctx.WithAdmin(ctx.Context(), a)))
	}}
}
