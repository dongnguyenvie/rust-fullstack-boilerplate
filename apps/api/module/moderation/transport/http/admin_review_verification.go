package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	verificationbiz "api/module/moderation/verification/biz"
)

// ReviewVerificationInput decides a selfie request (MOD-65).
type ReviewVerificationInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision enum.ModerationDecision `json:"decision" enum:"APPROVE,REJECT"`
		Reason   string                  `json:"reason,omitempty" enum:"pose_mismatch,face_mismatch,not_live,low_quality,multiple_people,other" doc:"Required to reject"`
	}
}

// VerificationItemOutput is the body of adminReviewVerification.
type VerificationItemOutput struct {
	Item VerificationItem `json:"item"`
}

func (h *Handler) registerAdminReviewVerification(api huma.API) {
	uc := verificationbiz.NewReviewVerification(h.VerificationStore, h.VerificationDeps)
	huma.Register(api, h.adminOp(api, "adminReviewVerification", post, "/admin/moderation/verifications/{id}/review", "Approves or rejects a selfie request (MOD-65)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *ReviewVerificationInput) (*httpx.Output[VerificationItemOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			item, err := uc.Run(ctx, id, in.ID, in.Body.Decision, in.Body.Reason)
			return httpx.Wrap(VerificationItemOutput{Item: verificationItemOf(item)}, err)
		})
}
