package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// RemoveBanEntryInput removes an entry by hand with a note (MOD-22).
type RemoveBanEntryInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Note string `json:"note" maxLength:"2000" doc:"At least 10 characters"`
	}
}

func (h *Handler) registerAdminRemoveBanEntry(api huma.API) {
	uc := biz.NewRemoveBanEntry(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminRemoveBanEntry", post, "/admin/moderation/ban-entries/{id}/remove", "Removes an entry by hand with a note (MOD-22)", enum.PermissionKeyBanListWrite),
		func(ctx context.Context, in *RemoveBanEntryInput) (*httpx.Output[ModerationOKOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			return httpx.Wrap(ModerationOKOutput{OK: true}, uc.Run(ctx, id, in.ID, in.Body.Note))
		})
}
