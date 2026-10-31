package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerVerifyAppStorePurchase(api huma.API) {
	uc := h.subscriptions()
	huma.Register(api, h.member(api, "verifyAppStorePurchase", http.MethodPost, "/subscriptions/app-store/purchases",
		"Verify a signed App Store transaction and grant its plan (SUB-7); the app finishes the transaction after this"),
		func(ctx context.Context, in *bodyInput[VerifyAppStorePurchaseInput]) (*httpx.Output[SubscriptionBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.VerifyAppStorePurchase(ctx, id, in.Body.SignedTransaction)
			return httpx.Wrap(subscriptionBodyOf(s), err)
		})
}
