package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerRedeemPromoCode(api huma.API) {
	promos, subs := h.promoCodes(), h.subscriptions()
	huma.Register(api, h.member(api, "redeemPromoCode", http.MethodPost, "/subscriptions/promo-codes/redeem",
		"Redeem a server promo code (SUB-29); failed attempts are limited per hour"),
		func(ctx context.Context, in *bodyInput[SubscriptionCodeInput]) (*httpx.Output[SubscriptionBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			if err := promos.Redeem(ctx, id, in.Body.Code); err != nil {
				return nil, err
			}
			s, err := subs.MySubscription(ctx, id)
			return httpx.Wrap(subscriptionBodyOf(s), err)
		})
}
