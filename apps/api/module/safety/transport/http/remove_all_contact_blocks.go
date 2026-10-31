package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/safety/biz"
)

func (h *Handler) registerRemoveAllContactBlocks(api huma.API) {
	uc := biz.NewRemoveAllContactBlocks(h.Store)
	huma.Register(api, huma.Operation{
		OperationID: "removeAllContactBlocks", Method: http.MethodDelete, Path: "/safety/contact-blocks",
		Summary: "Deletes every blocked contact hash (SAF-52)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[SafetyOKOutput], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(SafetyOKOutput{OK: true}, uc.Run(ctx, id))
	})
}
