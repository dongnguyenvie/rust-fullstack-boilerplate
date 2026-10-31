package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
)

func (h *Handler) registerDiscoveryDeck(api huma.API) {
	uc := biz.NewDeck(h.Store, h.Deps)
	huma.Register(api, h.memberOperation(api, "discoveryDeck", http.MethodGet, "/discovery/deck",
		"The next cards for the signed-in member (DIS-1..5)"),
		func(ctx context.Context, in *deckInput) (*httpx.Output[DeckPage], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			p, err := uc.Run(ctx, id, in.First, in.After)
			return httpx.Wrap(deckPageOf(p), err)
		})
}
