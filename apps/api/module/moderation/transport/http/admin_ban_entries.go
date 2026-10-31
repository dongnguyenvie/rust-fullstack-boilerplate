package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// BanEntriesInput pages the ban list (MOD-21).
type BanEntriesInput struct{ paging.Input }

// BanEntriesOutput is the body of adminBanEntries.
type BanEntriesOutput = paging.Page[BanEntry]

func (h *Handler) registerAdminBanEntries(api huma.API) {
	uc := biz.NewBanEntries(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminBanEntries", get, "/admin/moderation/ban-entries", "The ban list: hash prefixes only, newest first (MOD-21)", enum.PermissionKeyBanListRead),
		func(ctx context.Context, in *BanEntriesInput) (*httpx.Output[BanEntriesOutput], error) {
			page, err := uc.Run(ctx, in.Input)
			return httpx.Wrap(mapPage(page, banEntryOf), err)
		})
}
