package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// DownloadDataExportOutputBody is a storage URL valid 5 minutes (ACC-143).
type DownloadDataExportOutputBody struct {
	URL string `json:"url"`
}

func (h *Handler) registerDownloadDataExport(api huma.API) {
	uc := biz.NewDownloadDataExport(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "downloadDataExport", http.MethodPost, "/me/data-exports/{id}/download", "A 5-minute download URL", true),
		func(ctx context.Context, in *struct {
			ID string `path:"id"`
		}) (*httpx.Output[DownloadDataExportOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			url, err := uc.Run(ctx, id, in.ID)
			return httpx.Wrap(DownloadDataExportOutputBody{URL: url}, err)
		})
}
