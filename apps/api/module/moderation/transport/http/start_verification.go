package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	verificationbiz "api/module/moderation/verification/biz"
)

// VerificationStart is a new request and the pose to strike (MOD-60).
type VerificationStart struct {
	ID   string                `json:"id"`
	Pose enum.VerificationPose `json:"pose" enum:"PEACE_SIGN,THUMBS_UP,HAND_ON_CHIN,WAVE,TOUCH_NOSE,COVER_ONE_EYE"`
}

// StartVerificationOutput is the body of startVerification.
type StartVerificationOutput struct {
	Request VerificationStart `json:"request"`
}

func (h *Handler) registerStartVerification(api huma.API) {
	uc := verificationbiz.NewStartVerification(h.VerificationStore, h.VerificationDeps)
	huma.Register(api, h.memberOp(api, "startVerification", post, "/verification", "Opens a request with a random pose (MOD-60, MOD-61)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[StartVerificationOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			r, err := uc.Run(ctx, userID)
			return httpx.Wrap(StartVerificationOutput{Request: VerificationStart{ID: r.ID, Pose: r.Pose}}, err)
		})
}
