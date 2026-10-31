package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/safety/biz"
)

func (h *Handler) registerContactBlocks(api huma.API) {
	uc := biz.NewContactBlocks(h.Store)
	huma.Register(api, huma.Operation{
		OperationID: "contactBlocks", Method: http.MethodGet, Path: "/safety/contact-blocks",
		Summary: "Count and last sync of the blocked contact hashes (SAF-55)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[ContactBlockSummaryOutput], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		s, err := uc.Run(ctx, id)
		return httpx.Wrap(contactBlockSummaryOf(s), err)
	})
}
