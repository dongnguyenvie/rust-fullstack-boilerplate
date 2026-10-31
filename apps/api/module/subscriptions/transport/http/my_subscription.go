package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerMySubscription(api huma.API) {
	uc := h.subscriptions()
	huma.Register(api, h.member(api, "mySubscription", http.MethodGet, "/subscriptions/me",
		"The member's plan, status, renewal and the store's management link (SUB-4, SUB-16)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[SubscriptionBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.MySubscription(ctx, id)
			return httpx.Wrap(subscriptionBodyOf(s), err)
		})
}
