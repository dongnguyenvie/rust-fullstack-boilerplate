package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/matches/biz"
)

func (h *Handler) registerMarkMatchSeen(api huma.API) {
	uc := biz.NewMarkMatchSeen(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "markMatchSeen", Method: http.MethodPost, Path: "/matches/{id}/seen",
		Summary: "The viewer saw the match screen or the list row; idempotent (MAT-12)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *matchPath) (*httpx.Output[MatchesOK], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(MatchesOK{OK: true}, uc.Run(ctx, id, in.ID))
	})
}
