package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerVerifyPlayConsumable(api huma.API) {
	uc := h.consumables()
	huma.Register(api, h.member(api, "verifyPlayConsumable", http.MethodPost, "/subscriptions/play/consumables",
		"Verify a Google Play one-time purchase and credit it once (SUB-42); pending purchases grant nothing"),
		func(ctx context.Context, in *bodyInput[VerifyPlayPurchaseInput]) (*httpx.Output[SubscriptionBalancesBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b, err := uc.VerifyPlayConsumable(ctx, id, in.Body.ProductID, in.Body.PurchaseToken)
			return httpx.Wrap(balancesBodyOf(b), err)
		})
}
