package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/matches/biz"
)

func (h *Handler) registerMatch(api huma.API) {
	uc := biz.NewMatch(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "match", Method: http.MethodGet, Path: "/matches/{id}",
		Summary: "The \"It's a match\" screen for one match (MAT-10, MAT-13)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *matchPath) (*httpx.Output[MatchBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		m, err := uc.Run(ctx, id, in.ID)
		return httpx.Wrap(MatchBody{Match: matchModelOf(m)}, err)
	})
}
