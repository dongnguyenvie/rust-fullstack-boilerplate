package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	screeningbiz "api/module/moderation/screening/biz"
)

// ReviewPhotoInput decides a queued screening (MOD-15).
type ReviewPhotoInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision enum.ModerationDecision `json:"decision" enum:"APPROVE,REJECT"`
		Reason   string                  `json:"reason,omitempty" maxLength:"64" doc:"Required to reject"`
	}
}

// PhotoItemOutput is the body of adminReviewPhoto.
type PhotoItemOutput struct {
	Item PhotoItem `json:"item"`
}

func (h *Handler) registerAdminReviewPhoto(api huma.API) {
	uc := screeningbiz.NewReviewPhoto(h.ScreeningStore, h.ScreeningDeps)
	huma.Register(api, h.adminOp(api, "adminReviewPhoto", post, "/admin/moderation/photos/{id}/review", "Approves or rejects a queued photo or video (MOD-15)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *ReviewPhotoInput) (*httpx.Output[PhotoItemOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			item, err := uc.Run(ctx, id, in.ID, in.Body.Decision, in.Body.Reason)
			return httpx.Wrap(PhotoItemOutput{Item: photoItemOf(item)}, err)
		})
}
