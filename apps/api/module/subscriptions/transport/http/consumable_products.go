package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"

	"api/internal/enum"
)

// ConsumableProduct is one pack of the store catalog; the localised price comes from the store.
type ConsumableProduct struct {
	ProductID string              `json:"productId"`
	Kind      enum.ConsumableKind `json:"kind"`
	Quantity  int                 `json:"quantity"`
}

// ConsumableProductsBody is the body of consumableProducts.
type ConsumableProductsBody struct {
	Products []ConsumableProduct `json:"products"`
}

func (h *Handler) registerConsumableProducts(api huma.API) {
	uc := h.consumables()
	huma.Register(api, h.member(api, "consumableProducts", http.MethodGet, "/subscriptions/consumables/products",
		"The Super Like / Boost pack catalog (SUB-42)"),
		func(context.Context, *struct{}) (*httpx.Output[ConsumableProductsBody], error) {
			products := uc.Products()
			out := make([]ConsumableProduct, len(products))
			for i, p := range products {
				out[i] = ConsumableProduct{ProductID: p.ProductID, Kind: p.Kind, Quantity: p.Quantity}
			}
			return httpx.Wrap(ConsumableProductsBody{Products: out}, nil)
		})
}
