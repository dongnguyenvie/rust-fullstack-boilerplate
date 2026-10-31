package model

import (
	"fmt"
	"slices"
	"strings"

	"api/internal/enum"
)

// Mirrored from packages/core/src/constants/subscription.constant.ts; keep the values in sync.

// TierEntitlements is the SUB entitlements table: which tier grants what (SUB-5).
var TierEntitlements = map[enum.SubscriptionTier][]enum.PaidFeature{
	enum.SubscriptionTierFree: {},
	enum.SubscriptionTierPlus: {
		enum.PaidFeatureUnlimitedLikes, enum.PaidFeatureRewind, enum.PaidFeatureExtraSuperLikes,
		enum.PaidFeatureHideAgeDistance, enum.PaidFeatureIncognito, enum.PaidFeaturePassport,
	},
	enum.SubscriptionTierGold: {
		enum.PaidFeatureUnlimitedLikes, enum.PaidFeatureRewind, enum.PaidFeatureExtraSuperLikes,
		enum.PaidFeatureLikesYou, enum.PaidFeatureHideAgeDistance, enum.PaidFeatureIncognito,
		enum.PaidFeaturePassport, enum.PaidFeatureTopPicks,
	},
	enum.SubscriptionTierPlatinum: {
		enum.PaidFeatureUnlimitedLikes, enum.PaidFeatureRewind, enum.PaidFeatureExtraSuperLikes,
		enum.PaidFeatureLikesYou, enum.PaidFeatureHideAgeDistance, enum.PaidFeatureIncognito,
		enum.PaidFeaturePassport, enum.PaidFeaturePriorityLikes, enum.PaidFeatureSentLikes, enum.PaidFeatureTopPicks,
	},
}

// unlimited marks an unlimited quota in TierQuotas.
const unlimited = -1

// TierQuotas is SUB-1, SUB-2: the allowance per tier.
var TierQuotas = map[enum.SubscriptionTier]map[enum.QuotaKind]int{
	enum.SubscriptionTierFree:     {enum.QuotaKindLikes: 50, enum.QuotaKindSuperLikes: 1, enum.QuotaKindBoosts: 0},
	enum.SubscriptionTierPlus:     {enum.QuotaKindLikes: unlimited, enum.QuotaKindSuperLikes: 5, enum.QuotaKindBoosts: 1},
	enum.SubscriptionTierGold:     {enum.QuotaKindLikes: unlimited, enum.QuotaKindSuperLikes: 5, enum.QuotaKindBoosts: 1},
	enum.SubscriptionTierPlatinum: {enum.QuotaKindLikes: unlimited, enum.QuotaKindSuperLikes: 10, enum.QuotaKindBoosts: 2},
}

// TierRank is SUB-4: the higher plan wins when a member has several.
var TierRank = map[enum.SubscriptionTier]int{
	enum.SubscriptionTierFree: 0, enum.SubscriptionTierPlus: 1, enum.SubscriptionTierGold: 2, enum.SubscriptionTierPlatinum: 3,
}

// HasFeature reports whether tier grants f.
func HasFeature(tier enum.SubscriptionTier, f enum.PaidFeature) bool {
	return slices.Contains(TierEntitlements[tier], f)
}

// Quota is the allowance of tier for kind; nil = unlimited.
func Quota(tier enum.SubscriptionTier, kind enum.QuotaKind) *int {
	n, ok := TierQuotas[tier][kind]
	if !ok {
		n = TierQuotas[enum.SubscriptionTierFree][kind]
	}
	if n == unlimited {
		return nil
	}
	return &n
}

// Invite and promo numbers (SUB-28, SUB-33, SUB-34).
const (
	InviteRewardDays      = 7
	InviteMaxRewards      = 5
	InviteQualifyDays     = 7
	InviteApplyWindowDays = 7
	InviteCodeLength      = 8
	InviteAlphabet        = "ABCDEFGHJKMNPQRSTUVWXYZ23456789" // SUB-31: no 0/O, 1/I/L look-alikes
	productPrefix         = "hf_"
)

// SubscriptionProduct is one store subscription product (Products table); the same id on both stores.
type SubscriptionProduct struct {
	ID           string
	Tier         enum.SubscriptionTier
	PeriodMonths enum.SubscriptionPeriod
}

// ConsumableProduct is one Super Like / Boost pack (SUB-42).
type ConsumableProduct struct {
	ID       string
	Kind     enum.ConsumableKind
	Quantity int
}

func product(tier enum.SubscriptionTier, months enum.SubscriptionPeriod) SubscriptionProduct {
	return SubscriptionProduct{
		ID: fmt.Sprintf("%s%s_%dm", productPrefix, strings.ToLower(string(tier)), months), Tier: tier, PeriodMonths: months,
	}
}

func pack(kind enum.ConsumableKind, quantity int) ConsumableProduct {
	name := "boosts"
	if kind == enum.ConsumableKindSuperLikes {
		name = "super_likes"
	}
	return ConsumableProduct{ID: fmt.Sprintf("%s%s_%d", productPrefix, name, quantity), Kind: kind, Quantity: quantity}
}

// SubscriptionProducts is the store catalog; prices live in the store consoles (SUB-5).
var SubscriptionProducts = []SubscriptionProduct{
	product(enum.SubscriptionTierPlus, enum.SubscriptionPeriodMonth1),
	product(enum.SubscriptionTierPlus, enum.SubscriptionPeriodMonth6),
	product(enum.SubscriptionTierPlus, enum.SubscriptionPeriodMonth12),
	product(enum.SubscriptionTierGold, enum.SubscriptionPeriodMonth1),
	product(enum.SubscriptionTierGold, enum.SubscriptionPeriodMonth6),
	product(enum.SubscriptionTierGold, enum.SubscriptionPeriodMonth12),
	product(enum.SubscriptionTierPlatinum, enum.SubscriptionPeriodMonth1),
	product(enum.SubscriptionTierPlatinum, enum.SubscriptionPeriodMonth6),
	product(enum.SubscriptionTierPlatinum, enum.SubscriptionPeriodMonth12),
}

// ConsumableProducts is the SUB-42 catalog.
var ConsumableProducts = []ConsumableProduct{
	pack(enum.ConsumableKindSuperLikes, 5),
	pack(enum.ConsumableKindSuperLikes, 15),
	pack(enum.ConsumableKindSuperLikes, 30),
	pack(enum.ConsumableKindBoosts, 1),
	pack(enum.ConsumableKindBoosts, 5),
	pack(enum.ConsumableKindBoosts, 10),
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

// ConsumableProductByID is the pack, or false.
func ConsumableProductByID(id string) (ConsumableProduct, bool) {
	for _, p := range ConsumableProducts {
		if p.ID == id {
			return p, true
		}
	}
	return ConsumableProduct{}, false
}
