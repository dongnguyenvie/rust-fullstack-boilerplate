package http

import (
	"time"

	"api/internal/enum"
	"api/module/subscriptions/biz"
)

type bodyInput[T any] struct{ Body T }

// MySubscription is SUB-4, SUB-16: the member's current plan; the free plan has no status,
// expiry or store.
type MySubscription struct {
	Plan          enum.SubscriptionTier   `json:"plan"`
	Status        *enum.EntitlementStatus `json:"status" doc:"GRACE drives the update-your-payment-method banner (SUB-16)"`
	ExpiresAt     *time.Time              `json:"expiresAt"`
	WillRenew     bool                    `json:"willRenew"`
	Store         *enum.SubscriptionStore `json:"store"`
	ManagementURL *string                 `json:"managementUrl" doc:"The store's own subscription page; the app never cancels or changes a plan itself"`
	IsTrial       bool                    `json:"isTrial" doc:"SUB-25: in a store free-trial period"`
	Source        *enum.EntitlementSource `json:"source" doc:"What granted the plan; null on the free plan"`
}

// SubscriptionBody is every operation answering with the member's plan.
type SubscriptionBody struct {
	Subscription MySubscription `json:"subscription"`
}

func subscriptionBodyOf(s biz.MySubscription) SubscriptionBody {
	return SubscriptionBody{Subscription: MySubscription{
		Plan: s.Plan, Status: s.Status, ExpiresAt: s.ExpiresAt, WillRenew: s.WillRenew, Store: s.Store,
		ManagementURL: s.ManagementURL, IsTrial: s.IsTrial, Source: s.Source,
	}}
}

// VerifyAppStorePurchaseInput is SUB-7: the signed transaction (JWS) StoreKit hands the app.
type VerifyAppStorePurchaseInput struct {
	SignedTransaction string `json:"signedTransaction" minLength:"1" maxLength:"20000"`
}

// VerifyPlayPurchaseInput is SUB-7: the Play product and the purchase token Billing hands the app.
type VerifyPlayPurchaseInput struct {
	ProductID     string `json:"productId" minLength:"1" maxLength:"200"`
	PurchaseToken string `json:"purchaseToken" minLength:"1" maxLength:"4000"`
}
