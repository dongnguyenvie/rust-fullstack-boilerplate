// Package http is the REST surface of the subscriptions module: plan, products, store purchase
// verification and restore, consumables, promo codes and invites (member), promo codes (admin),
// and the store webhooks.
package http

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/subscriptions/biz"
)

const (
	tag      = "subscriptions"
	adminTag = "admin-subscriptions"
)

// Handler holds the use cases the operations call.
type Handler struct {
	Subscriptions *biz.Subscriptions
	Consumables   *biz.Consumables
	Promos        *biz.PromoCodes
	Referrals     *biz.Referrals
	Guards        *middleware.Guards
	Log           *slog.Logger
}

type output[T any] struct{ Body T }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func member(ctx context.Context) (string, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return "", apperror.Unauthenticated("member sign-in required")
	}
	return m.UserID, nil
}

// SubscriptionBody is every operation answering with the member's plan.
type SubscriptionBody struct {
	Subscription biz.MySubscription `json:"subscription"`
}

func subscription(s biz.MySubscription, err error) (*output[SubscriptionBody], error) {
	return wrap(SubscriptionBody{Subscription: s}, err)
}

// SubscriptionProductsBody is the body of subscriptionProducts.
type SubscriptionProductsBody struct {
	Products []biz.SubscriptionProduct `json:"products"`
}

// ConsumableProductsBody is the body of consumableProducts.
type ConsumableProductsBody struct {
	Products []biz.ConsumableProduct `json:"products"`
}

// SubscriptionBalancesBody is every operation answering with the member's purchased credits.
type SubscriptionBalancesBody struct {
	Balances biz.ConsumableBalances `json:"balances"`
}

func balances(b biz.ConsumableBalances, err error) (*output[SubscriptionBalancesBody], error) {
	return wrap(SubscriptionBalancesBody{Balances: b}, err)
}

// SubscriptionInviteBody is every operation answering with the member's invite.
type SubscriptionInviteBody struct {
	Invite biz.MyInvite `json:"invite"`
}

// VerifyAppStorePurchaseInput is SUB-7: the signed transaction (JWS) StoreKit hands the app.
type VerifyAppStorePurchaseInput struct {
	SignedTransaction string `json:"signedTransaction" minLength:"1" maxLength:"20000"`
}

// VerifyPlayPurchaseInput is SUB-7 / SUB-42: the Play product and the purchase token Billing hands the app.
type VerifyPlayPurchaseInput struct {
	ProductID     string `json:"productId" minLength:"1" maxLength:"200"`
	PurchaseToken string `json:"purchaseToken" minLength:"1" maxLength:"4000"`
}

// RestorePurchasesInput is SUB-10: what the device's store still holds.
type RestorePurchasesInput struct {
	Store              enum.SubscriptionStore `json:"store" enum:"APP_STORE,PLAY_STORE"`
	SignedTransactions []string               `json:"signedTransactions,omitempty" maxItems:"100" doc:"App Store: signed transactions (JWS) the device holds"`
	PurchaseTokens     []string               `json:"purchaseTokens,omitempty" maxItems:"100" doc:"Google Play purchase tokens"`
}

// SubscriptionCodeInput is a promo or invite code typed by the member.
type SubscriptionCodeInput struct {
	Code string `json:"code" minLength:"1" maxLength:"64"`
}

// AdminCreatePromoCodeInput is SUB-28.
type AdminCreatePromoCodeInput struct {
	Code           string                `json:"code" pattern:"^[A-Za-z0-9]{4,32}$"`
	Plan           enum.SubscriptionTier `json:"plan" enum:"PLUS,GOLD,PLATINUM"`
	DurationDays   int                   `json:"durationDays" minimum:"1" maximum:"365"`
	MaxRedemptions *int                  `json:"maxRedemptions,omitempty" minimum:"1"`
	ExpiresAt      *time.Time            `json:"expiresAt,omitempty"`
	Note           *string               `json:"note,omitempty" maxLength:"200"`
}

// AdminSetPromoCodeActiveInput turns a promo code on or off.
type AdminSetPromoCodeActiveInput struct {
	Active bool `json:"active"`
}

// AdminPromoCodesBody is the body of adminPromoCodes.
type AdminPromoCodesBody struct {
	PromoCodes []biz.PromoCode `json:"promoCodes"`
}

// PromoCodeBody is the body of the promo code mutations.
type PromoCodeBody struct {
	PromoCode biz.PromoCode `json:"promoCode"`
}

type bodyInput[T any] struct{ Body T }

type promoIDInput struct {
	ID   string `path:"id" format:"uuid"`
	Body AdminSetPromoCodeActiveInput
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}
	op := func(id, method, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
			Security: middleware.MemberSecurity, Middlewares: auth,
		}
	}

	huma.Register(api, op("mySubscription", http.MethodGet, "/subscriptions/me",
		"The member's plan, status, renewal and the store's management link (SUB-4, SUB-16)"),
		func(ctx context.Context, _ *struct{}) (*output[SubscriptionBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return subscription(h.Subscriptions.MySubscription(ctx, id))
		})

	huma.Register(api, op("subscriptionProducts", http.MethodGet, "/subscriptions/products",
		"The paywall catalog; localised prices come from the store by productId (SUB-5)"),
		func(context.Context, *struct{}) (*output[SubscriptionProductsBody], error) {
			return wrap(SubscriptionProductsBody{Products: h.Subscriptions.Products()}, nil)
		})

	huma.Register(api, op("verifyAppStorePurchase", http.MethodPost, "/subscriptions/app-store/purchases",
		"Verify a signed App Store transaction and grant its plan (SUB-7); the app finishes the transaction after this"),
		func(ctx context.Context, in *bodyInput[VerifyAppStorePurchaseInput]) (*output[SubscriptionBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return subscription(h.Subscriptions.VerifyAppStorePurchase(ctx, id, in.Body.SignedTransaction))
		})

	huma.Register(api, op("verifyPlayPurchase", http.MethodPost, "/subscriptions/play/purchases",
		"Verify, bind and acknowledge a Google Play subscription (SUB-7); the app finishes the purchase after this"),
		func(ctx context.Context, in *bodyInput[VerifyPlayPurchaseInput]) (*output[SubscriptionBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return subscription(h.Subscriptions.VerifyPlayPurchase(ctx, id, in.Body.ProductID, in.Body.PurchaseToken))
		})

	huma.Register(api, op("restorePurchases", http.MethodPost, "/subscriptions/restore",
		"Settings > Restore purchases (SUB-10): purchases that fail or belong to someone else are skipped"),
		func(ctx context.Context, in *bodyInput[RestorePurchasesInput]) (*output[SubscriptionBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return subscription(h.Subscriptions.RestorePurchases(ctx, id, in.Body.Store, in.Body.SignedTransactions, in.Body.PurchaseTokens))
		})

	huma.Register(api, op("redeemPromoCode", http.MethodPost, "/subscriptions/promo-codes/redeem",
		"Redeem a server promo code (SUB-29); failed attempts are limited per hour"),
		func(ctx context.Context, in *bodyInput[SubscriptionCodeInput]) (*output[SubscriptionBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			if err := h.Promos.Redeem(ctx, id, in.Body.Code); err != nil {
				return nil, err
			}
			return subscription(h.Subscriptions.MySubscription(ctx, id))
		})

	huma.Register(api, op("consumableProducts", http.MethodGet, "/subscriptions/consumables/products",
		"The Super Like / Boost pack catalog (SUB-42)"),
		func(context.Context, *struct{}) (*output[ConsumableProductsBody], error) {
			return wrap(ConsumableProductsBody{Products: h.Consumables.Products()}, nil)
		})

	huma.Register(api, op("myBalances", http.MethodGet, "/subscriptions/balances",
		"Purchased Super Likes and Boosts left (SUB-43)"),
		func(ctx context.Context, _ *struct{}) (*output[SubscriptionBalancesBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return balances(h.Consumables.Balances(ctx, id))
		})

	huma.Register(api, op("verifyAppStoreConsumable", http.MethodPost, "/subscriptions/app-store/consumables",
		"Verify a signed App Store consumable and credit it once (SUB-42)"),
		func(ctx context.Context, in *bodyInput[VerifyAppStorePurchaseInput]) (*output[SubscriptionBalancesBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return balances(h.Consumables.VerifyAppStoreConsumable(ctx, id, in.Body.SignedTransaction))
		})

	huma.Register(api, op("verifyPlayConsumable", http.MethodPost, "/subscriptions/play/consumables",
		"Verify a Google Play one-time purchase and credit it once (SUB-42); pending purchases grant nothing"),
		func(ctx context.Context, in *bodyInput[VerifyPlayPurchaseInput]) (*output[SubscriptionBalancesBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return balances(h.Consumables.VerifyPlayConsumable(ctx, id, in.Body.ProductID, in.Body.PurchaseToken))
		})

	huma.Register(api, op("myInvite", http.MethodGet, "/subscriptions/invite",
		"The member's invite code, link and reward progress (SUB-31)"),
		func(ctx context.Context, _ *struct{}) (*output[SubscriptionInviteBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			inv, err := h.Referrals.MyInvite(ctx, id)
			return wrap(SubscriptionInviteBody{Invite: inv}, err)
		})

	huma.Register(api, op("applyInviteCode", http.MethodPost, "/subscriptions/invite/apply",
		"Enter the code of the member who invited this one (SUB-32, SUB-35)"),
		func(ctx context.Context, in *bodyInput[SubscriptionCodeInput]) (*output[SubscriptionInviteBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			inv, err := h.Referrals.ApplyCode(ctx, id, in.Body.Code)
			return wrap(SubscriptionInviteBody{Invite: inv}, err)
		})

	h.registerAdmin(api)

	// gen:operations
}

func (h *Handler) registerAdmin(api huma.API) {
	mw := huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, enum.PermissionKeyAppConfigWrite)}
	op := func(id, method, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{adminTag},
			Security: middleware.AdminSecurity, Middlewares: mw,
		}
	}

	huma.Register(api, op("adminPromoCodes", http.MethodGet, "/admin/promo-codes", "Promo codes, newest first (SUB-28)"),
		func(ctx context.Context, _ *struct{}) (*output[AdminPromoCodesBody], error) {
			list, err := h.Promos.List(ctx)
			return wrap(AdminPromoCodesBody{PromoCodes: list}, err)
		})

	huma.Register(api, op("adminCreatePromoCode", http.MethodPost, "/admin/promo-codes",
		"Create a promo code granting a plan for some days (SUB-28); audited"),
		func(ctx context.Context, in *bodyInput[AdminCreatePromoCodeInput]) (*output[PromoCodeBody], error) {
			b := in.Body
			p, err := h.Promos.Create(ctx, biz.NewPromoCode{
				Code: b.Code, Plan: b.Plan, DurationDays: b.DurationDays, MaxRedemptions: b.MaxRedemptions,
				ExpiresAt: b.ExpiresAt, Note: b.Note,
			})
			return wrap(PromoCodeBody{PromoCode: p}, err)
		})

	huma.Register(api, op("adminSetPromoCodeActive", http.MethodPatch, "/admin/promo-codes/{id}",
		"Turn a promo code on or off; audited"),
		func(ctx context.Context, in *promoIDInput) (*output[PromoCodeBody], error) {
			p, err := h.Promos.SetActive(ctx, in.ID, in.Body.Active)
			return wrap(PromoCodeBody{PromoCode: p}, err)
		})
}
