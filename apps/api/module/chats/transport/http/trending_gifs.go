package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/middleware"
	"api/module/chats/biz"
)

// TrendingGifsInput is the input of trendingGifs.
type TrendingGifsInput struct {
	First int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 24 by default, at most 50"`
	After string `query:"after" doc:"Opaque endCursor of the previous page"`
}

func (h *Handler) registerTrendingGifs(api huma.API) {
	uc := biz.NewTrendingGifs(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "trendingGifs", Method: http.MethodGet, Path: "/gifs/trending",
		Summary: "CHA-72: the provider's trending GIFs, pg-13 or milder", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *TrendingGifsInput) (*httpx.Output[paging.Page[ChatGif]], error) {
		if _, err := httpx.MemberID(ctx); err != nil {
			return nil, err
		}
		page, err := uc.Run(ctx, in.First, in.After)
		return httpx.Wrap(chatGifPageOf(page), err)
	})
}
