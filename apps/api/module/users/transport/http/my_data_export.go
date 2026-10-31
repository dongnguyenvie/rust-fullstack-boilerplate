package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerMyDataExport(api huma.API) {
	uc := biz.NewMyDataExport(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "myDataExport", http.MethodGet, "/me/data-exports/latest", "My latest data export", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[DataExportOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			d, err := uc.Run(ctx, id)
			return httpx.Wrap(dataExportBodyOf(d), err)
		})
}
