package model

import (
	"fmt"
	"slices"

	"api/internal/enum"
)

// Mirrored from packages/core/src/constants/subscription.constant.ts; keep the values in sync.

// TierEntitlements is the SUB entitlements table: which tier grants what. One generic PREMIUM
// entitlement; a fork re-specs its own tiers.
var TierEntitlements = map[enum.SubscriptionTier][]enum.PaidFeature{
	enum.SubscriptionTierFree: {},
	// TODO(BP-1.8): PaidFeaturePassport goes with users' passport code.
	enum.SubscriptionTierPremium: {enum.PaidFeaturePremium, enum.PaidFeaturePassport},
}

// TierRank is SUB-4: the higher plan wins when a member has several.
var TierRank = map[enum.SubscriptionTier]int{
	enum.SubscriptionTierFree: 0, enum.SubscriptionTierPremium: 1,
}

// HasFeature reports whether tier grants f.
func HasFeature(tier enum.SubscriptionTier, f enum.PaidFeature) bool {
	return slices.Contains(TierEntitlements[tier], f)
}

// productPrefix starts every store product id; a fork sets its own bundle prefix.
const productPrefix = "bp_"

// SubscriptionProduct is one store subscription product (Products table); the same id on both stores.
type SubscriptionProduct struct {
	ID           string
	Tier         enum.SubscriptionTier
	PeriodMonths enum.SubscriptionPeriod
}

func product(tier enum.SubscriptionTier, months enum.SubscriptionPeriod) SubscriptionProduct {
	return SubscriptionProduct{ID: fmt.Sprintf("%spremium_%dm", productPrefix, months), Tier: tier, PeriodMonths: months}
}

// SubscriptionProducts is the store catalog; prices live in the store consoles (SUB-5).
var SubscriptionProducts = []SubscriptionProduct{
	product(enum.SubscriptionTierPremium, enum.SubscriptionPeriodMonth1),
	product(enum.SubscriptionTierPremium, enum.SubscriptionPeriodMonth6),
	product(enum.SubscriptionTierPremium, enum.SubscriptionPeriodMonth12),
}

// SubscriptionProductByID is the product, or false.
func SubscriptionProductByID(id string) (SubscriptionProduct, bool) {
	for _, p := range SubscriptionProducts {
		if p.ID == id {
			return p, true
		}
	}
	return SubscriptionProduct{}, false
}
