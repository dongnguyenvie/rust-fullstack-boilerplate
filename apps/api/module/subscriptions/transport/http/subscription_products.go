package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"

	"api/internal/enum"
)

// SubscriptionProduct is one row of the paywall; the localised price comes from the store.
type SubscriptionProduct struct {
	ProductID    string                `json:"productId"`
	Plan         enum.SubscriptionTier `json:"plan"`
	PeriodMonths int                   `json:"periodMonths"`
}

// SubscriptionProductsBody is the body of subscriptionProducts.
type SubscriptionProductsBody struct {
	Products []SubscriptionProduct `json:"products"`
}

func (h *Handler) registerSubscriptionProducts(api huma.API) {
	uc := h.subscriptions()
	huma.Register(api, h.member(api, "subscriptionProducts", http.MethodGet, "/subscriptions/products",
		"The paywall catalog; localised prices come from the store by productId (SUB-5)"),
		func(context.Context, *struct{}) (*httpx.Output[SubscriptionProductsBody], error) {
			products := uc.Products()
			out := make([]SubscriptionProduct, len(products))
			for i, p := range products {
				out[i] = SubscriptionProduct{ProductID: p.ProductID, Plan: p.Plan, PeriodMonths: p.PeriodMonths}
			}
			return httpx.Wrap(SubscriptionProductsBody{Products: out}, nil)
		})
}
