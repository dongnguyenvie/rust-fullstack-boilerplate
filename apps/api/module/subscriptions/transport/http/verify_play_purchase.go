package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerVerifyPlayPurchase(api huma.API) {
	uc := h.subscriptions()
	huma.Register(api, h.member(api, "verifyPlayPurchase", http.MethodPost, "/subscriptions/play/purchases",
		"Verify, bind and acknowledge a Google Play subscription (SUB-7); the app finishes the purchase after this"),
		func(ctx context.Context, in *bodyInput[VerifyPlayPurchaseInput]) (*httpx.Output[SubscriptionBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.VerifyPlayPurchase(ctx, id, in.Body.ProductID, in.Body.PurchaseToken)
			return httpx.Wrap(subscriptionBodyOf(s), err)
		})
}
