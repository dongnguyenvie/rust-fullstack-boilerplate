package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	verificationbiz "api/module/moderation/verification/biz"
)

// VerificationQueueInput pages the verification queue.
type VerificationQueueInput struct{ paging.Input }

// VerificationQueueOutput is the body of adminVerificationQueue.
type VerificationQueueOutput = paging.Page[VerificationItem]

func (h *Handler) registerAdminVerificationQueue(api huma.API) {
	uc := verificationbiz.NewVerificationQueue(h.VerificationStore, h.VerificationDeps)
	huma.Register(api, h.adminOp(api, "adminVerificationQueue", get, "/admin/moderation/verifications", "Pending selfie requests, oldest first (MOD-64)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *VerificationQueueInput) (*httpx.Output[VerificationQueueOutput], error) {
			page, err := uc.Run(ctx, in.Input)
			return httpx.Wrap(mapPage(page, verificationItemOf), err)
		})
}
