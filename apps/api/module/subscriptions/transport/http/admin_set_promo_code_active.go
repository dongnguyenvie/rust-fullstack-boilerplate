package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

// AdminSetPromoCodeActiveInput turns a promo code on or off.
type AdminSetPromoCodeActiveInput struct {
	Active bool `json:"active"`
}

type promoIDInput struct {
	ID   string `path:"id" format:"uuid"`
	Body AdminSetPromoCodeActiveInput
}

func (h *Handler) registerAdminSetPromoCodeActive(api huma.API) {
	uc := h.promoCodes()
	huma.Register(api, h.admin(api, "adminSetPromoCodeActive", http.MethodPatch, "/admin/promo-codes/{id}",
		"Turn a promo code on or off; audited"),
		func(ctx context.Context, in *promoIDInput) (*httpx.Output[PromoCodeBody], error) {
			p, err := uc.SetActive(ctx, in.ID, in.Body.Active)
			return httpx.Wrap(PromoCodeBody{PromoCode: promoCodeOf(p)}, err)
		})
}
