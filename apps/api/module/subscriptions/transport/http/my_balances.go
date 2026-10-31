package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerMyBalances(api huma.API) {
	uc := h.consumables()
	huma.Register(api, h.member(api, "myBalances", http.MethodGet, "/subscriptions/balances",
		"Purchased Super Likes and Boosts left (SUB-43)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[SubscriptionBalancesBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b, err := uc.Balances(ctx, id)
			return httpx.Wrap(balancesBodyOf(b), err)
		})
}
