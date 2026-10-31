package http

import (
	"strings"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/internal/enum"
	"api/module/appconfig/biz"
)

// exempt are the operations that stay open during maintenance and for outdated builds (the app
// must be able to explain itself).
var exempt = map[string]bool{"appStatus": true, "legalDocument": true, "legalDocumentVersions": true}

// Gate is a huma middleware for every operation (APP-25, APP-26): MAINTENANCE while maintenance
// is on, UPGRADE_REQUIRED for a client below the minimum (headers `x-platform`, `x-app-version`).
// Staff operations (/v1/admin/...) and the exempt operations pass.
func (h *Handler) Gate(api huma.API) func(huma.Context, func(huma.Context)) {
	uc := biz.NewGate(h.Store, h.Deps)
	return func(ctx huma.Context, next func(huma.Context)) {
		op := ctx.Operation()
		if op == nil || exempt[op.OperationID] || strings.HasPrefix(op.Path, "/v1/admin/") {
			next(ctx)
			return
		}
		p := enum.DevicePlatform(strings.ToUpper(strings.TrimSpace(ctx.Header("x-platform"))))
		if p == "" {
			p = enum.DevicePlatform(strings.ToUpper(strings.TrimSpace(ctx.Header("x-app-platform"))))
		}
		if p != enum.DevicePlatformIos && p != enum.DevicePlatformAndroid && p != enum.DevicePlatformWeb {
			p = ""
		}
		if err := uc.Run(ctx.Context(), p, strings.TrimSpace(ctx.Header("x-app-version"))); err != nil {
			e := apperror.From(err)
			_ = huma.WriteErr(api, ctx, e.Status, e.Message, e)
			return
		}
		next(ctx)
	}
}
