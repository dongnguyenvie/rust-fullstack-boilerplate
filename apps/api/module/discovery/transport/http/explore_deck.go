package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
)

type exploreInput struct {
	Theme string `path:"theme" maxLength:"64" doc:"An EXPLORE_THEMES key"`
	deckInput
}

func (h *Handler) registerExploreDeck(api huma.API) {
	uc := biz.NewExploreDeck(h.Store, h.Deps)
	huma.Register(api, h.memberOperation(api, "exploreDeck", http.MethodGet, "/discovery/explore/{theme}",
		"An Explore deck: the deck with the theme's filter (DIS-131)"),
		func(ctx context.Context, in *exploreInput) (*httpx.Output[DeckPage], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			p, err := uc.Run(ctx, id, in.Theme, in.First, in.After)
			return httpx.Wrap(deckPageOf(p), err)
		})
}
