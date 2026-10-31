package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerRequestDataExport(api huma.API) {
	uc := biz.NewRequestDataExport(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "requestDataExport", http.MethodPost, "/me/data-exports", "Ask for a copy of my data", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[DataExportOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			d, err := uc.Run(ctx, id)
			return httpx.Wrap(dataExportBodyOf(d), err)
		})
}
