package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
)

// MyCardPreview is the body of myCardPreview.
type MyCardPreview struct {
	Card DeckCard `json:"card"`
}

func (h *Handler) registerMyCardPreview(api huma.API) {
	uc := biz.NewMyCardPreview(h.Deps)
	huma.Register(api, h.memberOperation(api, "myCardPreview", http.MethodGet, "/discovery/my-card",
		"My own card as other members see it in their deck (PRO-40)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MyCardPreview], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			card, err := uc.Run(ctx, id)
			return httpx.Wrap(MyCardPreview{Card: deckCardOf(card)}, err)
		})
}
