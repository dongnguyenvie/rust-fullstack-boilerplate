package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/matches/biz"
)

func (h *Handler) registerExtendMatch(api huma.API) {
	uc := biz.NewExtendMatch(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "extendMatch", Method: http.MethodPost, Path: "/matches/{id}/extend",
		Summary: "+24 h on a match without messages, once per match (MAT-64)", Tags: []string{tag},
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
