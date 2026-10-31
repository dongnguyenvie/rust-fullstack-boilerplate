package model

import (
	"time"

	"api/internal/enum"
)

// Cache, locks and limits.
const (
	// EntitlementCacheTTL keeps a member's plan; every change drops it.
	EntitlementCacheTTL    = 5 * time.Minute
	EntitlementCachePrefix = "entitlements:"
	// CodeAttemptsLimit is SUB-29: failed promo / invite code attempts per member per hour.
	CodeAttemptsLimit  = 10
	CodeAttemptsWindow = time.Hour
	CodeAttemptsPrefix = "subscriptions:code-attempts:"
	// SweepBatch is how many past-due entitlements one sweep ends.
	SweepBatch = 500
	// ReconcilePage is the page of the SUB-14 reconciliation.
	ReconcilePage = 200
	// RestoreMax is how many transactions one restore re-verifies (SUB-10).
	RestoreMax = 20
	// ReferralStaleDays drops a referral whose invitee never finished onboarding.
	ReferralStaleDays = 60
	// PromoListMax is the admin promo code list size.
	PromoListMax = 200
)

// ManagementURL is SUB-16: where the "update your payment method" banner links.
var ManagementURL = map[enum.SubscriptionStore]string{
	enum.SubscriptionStoreAppStore:  "https://apps.apple.com/account/subscriptions",
	enum.SubscriptionStorePlayStore: "https://play.google.com/store/account/subscriptions",
}

// Admin audit vocabulary of promo codes.
const (
	AuditActionPromoCodeCreate    = "promo_code.create"
	AuditActionPromoCodeSetActive = "promo_code.set_active"
	AuditEntityPromoCode          = "PromoCode"
)
