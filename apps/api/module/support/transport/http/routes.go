// Package http is the REST surface of the support module, one file per operation (ENG-355).
package http

import (
	"strings"

	"github.com/danielgtaylor/huma/v2"

	"api/common/reqctx"
	"api/component/ratelimit"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/middleware"
	"api/module/support/biz"
)

const (
	tag      = "support"
	adminTag = "admin-support"
)

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store     biz.Store
	Deps      biz.Deps
	Guards    *middleware.Guards
	Tokens    tokenprovider.Provider
	RateLimit ratelimit.Limiter
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerSubmitSupportRequest(api)
	h.registerCreateSupportScreenshotUpload(api)
	h.registerConfirmSupportScreenshotUpload(api)
	h.registerAdminSupportRequests(api)
	h.registerAdminSupportRequest(api)
	h.registerAdminCloseSupportRequest(api)
	// gen:operations
}

// optionalMember sets the member when the request carries a valid access token and leaves the
// request anonymous otherwise (the website form).
func (h *Handler) optionalMember() func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		if hdr := ctx.Header("Authorization"); len(hdr) > 7 && strings.EqualFold(hdr[:7], "bearer ") {
			if c, err := h.Tokens.Parse(strings.TrimSpace(hdr[7:]), tokenprovider.AudienceMember); err == nil {
				ctx = huma.WithContext(ctx, reqctx.WithMember(ctx.Context(), reqctx.Member{UserID: c.Subject, SessionID: c.SessionID}))
			}
		}
		next(ctx)
	}
}

// admin guards an operation with the admin session and the permission.
func (h *Handler) admin(api huma.API, p enum.PermissionKey) huma.Middlewares {
	return huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, p)}
}
