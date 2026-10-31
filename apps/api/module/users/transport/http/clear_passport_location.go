package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerClearPassportLocation(api huma.API) {
	uc := biz.NewClearPassportLocation(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "clearPassport", http.MethodDelete, "/me/passport", "Back to my real location", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[PassportOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.Run(ctx, id)
			return httpx.Wrap(passportBodyOf(s), err)
		})
}
