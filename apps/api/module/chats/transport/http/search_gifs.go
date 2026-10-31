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

// SearchGifsInput is the input of searchGifs.
type SearchGifsInput struct {
	Query  string `query:"query" maxLength:"200" doc:"Empty is the trending list"`
	First  int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 24 by default, at most 50"`
	After  string `query:"after" doc:"Opaque endCursor of the previous page"`
	Locale string `query:"locale" enum:"en,vi"`
}

func (h *Handler) registerSearchGifs(api huma.API) {
	uc := biz.NewSearchGifs(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "searchGifs", Method: http.MethodGet, Path: "/gifs/search",
		Summary: "CHA-72: GIF search; an empty query is the trending list. Rate limited per member", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *SearchGifsInput) (*httpx.Output[paging.Page[ChatGif]], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		page, err := uc.Run(ctx, id, in.Query, in.First, in.After, in.Locale)
		return httpx.Wrap(chatGifPageOf(page), err)
	})
}
