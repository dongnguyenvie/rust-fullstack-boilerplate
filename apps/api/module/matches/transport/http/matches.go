package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/middleware"
	"api/module/matches/biz"
)

type matchesInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"30" doc:"Page size (MAT-22)"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

func (h *Handler) registerMatches(api huma.API) {
	uc := biz.NewMatches(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "matches", Method: http.MethodGet, Path: "/matches",
		Summary: "Active matches, newest first (MAT-20..24)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *matchesInput) (*httpx.Output[paging.Page[MatchModel]], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		page, err := uc.Run(ctx, id, in.First, in.After)
		return httpx.Wrap(paging.Page[MatchModel]{Data: matchModelsOf(page.Data), PageInfo: page.PageInfo}, err)
	})
}
