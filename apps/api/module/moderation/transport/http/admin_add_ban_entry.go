package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// AddBanEntryInput lists a value by hand (MOD-23).
type AddBanEntryInput struct {
	Body struct {
		Kind   string `json:"kind" enum:"EMAIL,PROVIDER_SUBJECT,PHONE"`
		Value  string `json:"value" minLength:"1" maxLength:"320" doc:"Hashed on the way in, never stored"`
		Reason string `json:"reason" maxLength:"64"`
		Note   string `json:"note" maxLength:"2000" doc:"At least 10 characters"`
	}
}

// BanEntryOutput is the body of adminAddBanEntry.
type BanEntryOutput struct {
	Entry BanEntry `json:"entry"`
}

func (h *Handler) registerAdminAddBanEntry(api huma.API) {
	uc := biz.NewAddBanEntry(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminAddBanEntry", post, "/admin/moderation/ban-entries", "Lists a value by hand (MOD-23)", enum.PermissionKeyBanListWrite),
		func(ctx context.Context, in *AddBanEntryInput) (*httpx.Output[BanEntryOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			e, err := uc.Run(ctx, id, biz.AddBanEntryInput{Kind: in.Body.Kind, Value: in.Body.Value, Reason: in.Body.Reason, Note: in.Body.Note})
			return httpx.Wrap(BanEntryOutput{Entry: banEntryOf(e)}, err)
		})
}
