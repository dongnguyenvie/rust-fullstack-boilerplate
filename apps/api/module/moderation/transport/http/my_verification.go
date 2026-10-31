package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	verificationbiz "api/module/moderation/verification/biz"
)

func (h *Handler) registerMyVerification(api huma.API) {
	uc := verificationbiz.NewMyVerification(h.VerificationStore, h.VerificationDeps)
	huma.Register(api, h.memberOp(api, "myVerification", get, "/verification", "The member's selfie verification state (MOD-63)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[VerificationOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			v, err := uc.Run(ctx, userID)
			return httpx.Wrap(verificationOutputOf(v), err)
		})
}
