package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerMyPassport(api huma.API) {
	uc := biz.NewMyPassport(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "myPassport", http.MethodGet, "/me/passport", "My passport", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[PassportOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.Run(ctx, id)
			return httpx.Wrap(passportBodyOf(s), err)
		})
}
