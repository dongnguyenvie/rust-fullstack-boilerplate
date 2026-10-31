package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	verificationbiz "api/module/moderation/verification/biz"
)

func (h *Handler) registerSubmitVerification(api huma.API) {
	uc := verificationbiz.NewSubmitVerification(h.VerificationStore, h.VerificationDeps)
	huma.Register(api, h.memberOp(api, "submitVerification", post, "/verification/{id}/submit", "Confirms the selfie and makes the request pending (MOD-62). Idempotent"),
		func(ctx context.Context, in *idPath) (*httpx.Output[VerificationOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID, in.ID)
			return httpx.Wrap(verificationOutputOf(v), err)
		})
}
