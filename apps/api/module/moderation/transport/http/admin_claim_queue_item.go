package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

var claimPermission = map[enum.QueueItemType]enum.PermissionKey{
	enum.QueueItemTypePhoto:        enum.PermissionKeyPhotoReview,
	enum.QueueItemTypeReport:       enum.PermissionKeyReportResolve,
	enum.QueueItemTypeVerification: enum.PermissionKeyPhotoReview,
}

// ClaimInput is the body of adminClaimQueueItem and adminReleaseQueueItem (MOD-12).
type ClaimInput struct {
	Body struct {
		Type enum.QueueItemType `json:"type" enum:"PHOTO,REPORT,VERIFICATION"`
		ID   string             `json:"id" format:"uuid"`
	}
}

// ClaimOutput is the body of adminClaimQueueItem.
type ClaimOutput struct {
	Claim Claim `json:"claim"`
}

func (h *Handler) registerAdminClaimQueueItem(api huma.API) {
	uc := biz.NewClaimItem(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminClaimQueueItem", post, "/admin/moderation/claims", "Takes or refreshes a 30-minute claim on a queue item (MOD-12)"),
		func(ctx context.Context, in *ClaimInput) (*httpx.Output[ClaimOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			if err := grants(ctx, claimPermission[in.Body.Type]); err != nil {
				return nil, err
			}
			c, err := uc.Run(ctx, id, in.Body.Type, in.Body.ID)
			return httpx.Wrap(ClaimOutput{Claim: claimOf(c)}, err)
		})
}
