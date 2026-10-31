// Package http is the REST surface of the moderation module: the member's notices and selfie
// verification, the public appeal, and the moderator queues and actions of the admin console, one
// file per operation (ENG-355), and the sections of the admin member page (sections.go). Each
// operation builds its use case from the module's store and deps, or from the screening and
// verification sub-folders' ones.
package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/moderation/biz"
	screeningbiz "api/module/moderation/screening/biz"
	verificationbiz "api/module/moderation/verification/biz"
)

const (
	tag      = "moderation"
	adminTag = "admin-moderation"
)

// Handler holds what the operations build their use cases from: the module's store and deps
// (queues, sanctions, ban list, appeals) and the screening and verification ones.
type Handler struct {
	Store             biz.Store
	Deps              biz.Deps
	ScreeningStore    screeningbiz.Store
	ScreeningDeps     screeningbiz.Deps
	VerificationStore verificationbiz.Store
	VerificationDeps  verificationbiz.Deps
	Guards            *middleware.Guards
}

func adminID(ctx context.Context) (string, error) {
	a, found := reqctx.AdminFrom(ctx)
	if !found {
		return "", apperror.Unauthenticated("admin sign-in required")
	}
	return a.AdminID, nil
}

// grants checks permissions that depend on the input (the permission of a sanction or a claim).
func grants(ctx context.Context, perms ...enum.PermissionKey) error {
	a, found := reqctx.AdminFrom(ctx)
	if !found {
		return apperror.Unauthenticated("admin sign-in required")
	}
	for _, p := range perms {
		if !enum.RoleName(a.Role).Grants(p) {
			return apperror.Forbidden(apperror.CodePermissionRequired, "")
		}
	}
	return nil
}

func (h *Handler) memberOp(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Tags: []string{tag}, Summary: summary,
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// adminOp is a staff operation; perms are checked before the handler runs, none means any admin.
func (h *Handler) adminOp(api huma.API, id, method, path, summary string, perms ...enum.PermissionKey) huma.Operation {
	mw := huma.Middlewares{h.Guards.AdminAuth(api)}
	if len(perms) > 0 {
		mw = append(mw, middleware.RequirePermission(api, perms...))
	}
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Tags: []string{adminTag}, Summary: summary,
		Security: middleware.AdminSecurity, Middlewares: mw,
	}
}

var (
	get  = nethttp.MethodGet
	post = nethttp.MethodPost
)

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	h.registerMyModerationNotices(api)
	h.registerAcknowledgeModerationNotice(api)
	h.registerSubmitBanAppeal(api)
	h.registerAdminClaimQueueItem(api)
	h.registerAdminReleaseQueueItem(api)
	h.registerAdminReportQueue(api)
	h.registerAdminModerationQueueCounts(api)
	h.registerAdminReport(api)
	h.registerAdminResolveReport(api)
	h.registerAdminFlagQueue(api)
	h.registerAdminDismissFlag(api)
	h.registerAdminPhotoQueue(api)
	h.registerAdminReviewPhoto(api)
	h.registerAdminModerateUser(api)
	h.registerAdminModerationActions(api)
	h.registerAdminBanEntries(api)
	h.registerAdminAddBanEntry(api)
	h.registerAdminRemoveBanEntry(api)
	h.registerAdminAppealQueue(api)
	h.registerAdminDecideBanAppeal(api)
	h.registerAdminVerificationQueue(api)
	h.registerAdminReviewVerification(api)
	h.registerMyVerification(api)
	h.registerStartVerification(api)
	h.registerCreateVerificationUpload(api)
	h.registerSubmitVerification(api)
	// gen:operations
}
