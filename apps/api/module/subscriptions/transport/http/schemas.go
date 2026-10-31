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
	Source        *enum.EntitlementSource `json:"source" doc:"SUB-30: what granted the plan; null on the free plan"`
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

// ConsumableBalances are SUB-43: purchased credits left.
type ConsumableBalances struct {
	SuperLikes int `json:"superLikes"`
	Boosts     int `json:"boosts"`
}

// SubscriptionBalancesBody is every operation answering with the member's purchased credits.
type SubscriptionBalancesBody struct {
	Balances ConsumableBalances `json:"balances"`
}

func balancesBodyOf(b biz.ConsumableBalances) SubscriptionBalancesBody {
	return SubscriptionBalancesBody{Balances: ConsumableBalances{SuperLikes: b.SuperLikes, Boosts: b.Boosts}}
}

// MyInvite is SUB-31: the member's code, link and how far the rewards are.
type MyInvite struct {
	Code          string `json:"code"`
	Link          string `json:"link"`
	RewardDays    int    `json:"rewardDays"`
	MaxRewards    int    `json:"maxRewards"`
	RewardedCount int    `json:"rewardedCount" doc:"Rewards earned so far (REWARDED referrals)"`
	PendingCount  int    `json:"pendingCount" doc:"Invitees who have not reached the active days yet"`
	CanApplyCode  bool   `json:"canApplyCode" doc:"SUB-32: this member can still enter someone else's code"`
	Invited       bool   `json:"invited" doc:"This member was invited by someone"`
}

// SubscriptionInviteBody is every operation answering with the member's invite.
type SubscriptionInviteBody struct {
	Invite MyInvite `json:"invite"`
}

func inviteBodyOf(i biz.MyInvite) SubscriptionInviteBody {
	return SubscriptionInviteBody{Invite: MyInvite{
		Code: i.Code, Link: i.Link, RewardDays: i.RewardDays, MaxRewards: i.MaxRewards, RewardedCount: i.RewardedCount,
		PendingCount: i.PendingCount, CanApplyCode: i.CanApplyCode, Invited: i.Invited,
	}}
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

// SubscriptionCodeInput is a promo or invite code typed by the member.
type SubscriptionCodeInput struct {
	Code string `json:"code" minLength:"1" maxLength:"64"`
}

// PromoCode is a server promo code as the console shows it.
type PromoCode struct {
	ID             string                `json:"id"`
	Code           string                `json:"code"`
	Plan           enum.SubscriptionTier `json:"plan"`
	DurationDays   int                   `json:"durationDays"`
	MaxRedemptions *int                  `json:"maxRedemptions"`
	RedeemedCount  int                   `json:"redeemedCount"`
	ExpiresAt      *time.Time            `json:"expiresAt"`
	Active         bool                  `json:"active"`
	Note           *string               `json:"note"`
	CreatedAt      time.Time             `json:"createdAt"`
}

func promoCodeOf(p biz.PromoCode) PromoCode {
	return PromoCode{
		ID: p.ID, Code: p.Code, Plan: p.Plan, DurationDays: p.DurationDays, MaxRedemptions: p.MaxRedemptions,
		RedeemedCount: p.RedeemedCount, ExpiresAt: p.ExpiresAt, Active: p.Active, Note: p.Note, CreatedAt: p.CreatedAt,
	}
}

// PromoCodeBody is the body of the promo code mutations.
type PromoCodeBody struct {
	PromoCode PromoCode `json:"promoCode"`
}
