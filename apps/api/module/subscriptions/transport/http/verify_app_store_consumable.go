package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerVerifyAppStoreConsumable(api huma.API) {
	uc := h.consumables()
	huma.Register(api, h.member(api, "verifyAppStoreConsumable", http.MethodPost, "/subscriptions/app-store/consumables",
		"Verify a signed App Store consumable and credit it once (SUB-42)"),
		func(ctx context.Context, in *bodyInput[VerifyAppStorePurchaseInput]) (*httpx.Output[SubscriptionBalancesBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b, err := uc.VerifyAppStoreConsumable(ctx, id, in.Body.SignedTransaction)
			return httpx.Wrap(balancesBodyOf(b), err)
		})
}
