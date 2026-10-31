package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"

	"time"

	"api/internal/enum"
	"api/module/subscriptions/biz"
)

// AdminCreatePromoCodeInput is SUB-28.
type AdminCreatePromoCodeInput struct {
	Code           string                `json:"code" pattern:"^[A-Za-z0-9]{4,32}$"`
	Plan           enum.SubscriptionTier `json:"plan" enum:"PLUS,GOLD,PLATINUM"`
	DurationDays   int                   `json:"durationDays" minimum:"1" maximum:"365"`
	MaxRedemptions *int                  `json:"maxRedemptions,omitempty" minimum:"1"`
	ExpiresAt      *time.Time            `json:"expiresAt,omitempty"`
	Note           *string               `json:"note,omitempty" maxLength:"200"`
}

func (h *Handler) registerAdminCreatePromoCode(api huma.API) {
	uc := h.promoCodes()
	huma.Register(api, h.admin(api, "adminCreatePromoCode", http.MethodPost, "/admin/promo-codes",
		"Create a promo code granting a plan for some days (SUB-28); audited"),
		func(ctx context.Context, in *bodyInput[AdminCreatePromoCodeInput]) (*httpx.Output[PromoCodeBody], error) {
			b := in.Body
			p, err := uc.Create(ctx, biz.NewPromoCode{
				Code: b.Code, Plan: b.Plan, DurationDays: b.DurationDays, MaxRedemptions: b.MaxRedemptions,
				ExpiresAt: b.ExpiresAt, Note: b.Note,
			})
			return httpx.Wrap(PromoCodeBody{PromoCode: promoCodeOf(p)}, err)
		})
}
