// Package http is the REST surface of the appconfig module, one file per operation (ENG-355): the
// public status, legal documents and the staff settings.
package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/appconfig/biz"
)

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	h.registerAppStatus(api)
	h.registerLegalDocument(api)
	h.registerLegalDocumentVersions(api)
	h.registerAdminAppConfig(api)
	h.registerAdminUpdateAppConfig(api)
	h.registerAdminLegalDocument(api)
	h.registerAdminPublishLegalDocument(api)
	// gen:operations
}

// adminMiddlewares guard the staff operations: an admin session with the app config write permission.
func (h *Handler) adminMiddlewares(api huma.API) huma.Middlewares {
	return huma.Middlewares{
		h.Guards.AdminAuth(api),
		middleware.RequirePermission(api, enum.PermissionKeyAppConfigWrite),
	}
}

// adminMeta is the admin and the client of a staff request, for the audit log.
func adminMeta(ctx context.Context) (string, biz.Meta, error) {
	a, ok := reqctx.AdminFrom(ctx)
	if !ok {
		return "", biz.Meta{}, apperror.Unauthenticated("admin sign-in required")
	}
	c := reqctx.ClientFrom(ctx)
	return a.AdminID, biz.Meta{IP: c.IP, UserAgent: c.UserAgent}, nil
}
