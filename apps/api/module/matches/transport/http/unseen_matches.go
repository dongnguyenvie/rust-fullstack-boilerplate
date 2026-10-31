package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/matches/biz"
)

// UnseenMatches is the body of unseenMatches.
type UnseenMatches struct {
	Matches []MatchModel `json:"matches"`
}

func (h *Handler) registerUnseenMatches(api huma.API) {
	uc := biz.NewUnseenMatches(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "unseenMatches", Method: http.MethodGet, Path: "/matches/unseen",
		Summary: "Matches the viewer has not seen, newest first, for the replay on app open (MAT-12)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[UnseenMatches], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		list, err := uc.Run(ctx, id)
		return httpx.Wrap(UnseenMatches{Matches: matchModelsOf(list)}, err)
	})
}
