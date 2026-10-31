package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"

	"api/internal/enum"
)

// RestorePurchasesInput is SUB-10: what the device's store still holds.
type RestorePurchasesInput struct {
	Store              enum.SubscriptionStore `json:"store" enum:"APP_STORE,PLAY_STORE"`
	SignedTransactions []string               `json:"signedTransactions,omitempty" maxItems:"100" doc:"App Store: signed transactions (JWS) the device holds"`
	PurchaseTokens     []string               `json:"purchaseTokens,omitempty" maxItems:"100" doc:"Google Play purchase tokens"`
}

func (h *Handler) registerRestorePurchases(api huma.API) {
	uc := h.subscriptions()
	huma.Register(api, h.member(api, "restorePurchases", http.MethodPost, "/subscriptions/restore",
		"Settings > Restore purchases (SUB-10): purchases that fail or belong to someone else are skipped"),
		func(ctx context.Context, in *bodyInput[RestorePurchasesInput]) (*httpx.Output[SubscriptionBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.RestorePurchases(ctx, id, in.Body.Store, in.Body.SignedTransactions, in.Body.PurchaseTokens)
			return httpx.Wrap(subscriptionBodyOf(s), err)
		})
}
