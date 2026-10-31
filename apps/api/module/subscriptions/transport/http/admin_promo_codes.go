package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

// AdminPromoCodesBody is the body of adminPromoCodes.
type AdminPromoCodesBody struct {
	PromoCodes []PromoCode `json:"promoCodes"`
}

func (h *Handler) registerAdminPromoCodes(api huma.API) {
	uc := h.promoCodes()
	huma.Register(api, h.admin(api, "adminPromoCodes", http.MethodGet, "/admin/promo-codes", "Promo codes, newest first (SUB-28)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[AdminPromoCodesBody], error) {
			list, err := uc.List(ctx)
			out := make([]PromoCode, len(list))
			for i, p := range list {
				out[i] = promoCodeOf(p)
			}
			return httpx.Wrap(AdminPromoCodesBody{PromoCodes: out}, err)
		})
}
