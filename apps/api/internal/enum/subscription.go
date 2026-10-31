// Code mirrored from packages/core/src/enums/subscription.enum.ts; keep the values in sync.

package enum

// SubscriptionStore mirrors SubscriptionStore (packages/core enums/subscription.enum.ts).
//
// Where a purchase was made. Real money only goes through the stores (P7).
type SubscriptionStore string

// SubscriptionStore values.
const (
	SubscriptionStoreAppStore  SubscriptionStore = "APP_STORE"
	SubscriptionStorePlayStore SubscriptionStore = "PLAY_STORE"
)

// SubscriptionStoreValues lists every SubscriptionStore.
var SubscriptionStoreValues = []SubscriptionStore{SubscriptionStoreAppStore, SubscriptionStorePlayStore}

// StoreEnvironment mirrors StoreEnvironment (packages/core enums/subscription.enum.ts).
//
// The store's environment a transaction was made in.
type StoreEnvironment string

// StoreEnvironment values.
const (
	StoreEnvironmentSandbox    StoreEnvironment = "SANDBOX"
	StoreEnvironmentProduction StoreEnvironment = "PRODUCTION"
)

// StoreEnvironmentValues lists every StoreEnvironment.
var StoreEnvironmentValues = []StoreEnvironment{StoreEnvironmentSandbox, StoreEnvironmentProduction}

// StoreTransactionStatus mirrors StoreTransactionStatus (packages/core enums/subscription.enum.ts).
//
// Lifecycle of one store transaction (the subscription as the store reports it).
type StoreTransactionStatus string

// StoreTransactionStatus values.
const (
	StoreTransactionStatusActive  StoreTransactionStatus = "ACTIVE"
	StoreTransactionStatusGrace   StoreTransactionStatus = "GRACE"
	StoreTransactionStatusOnHold  StoreTransactionStatus = "ON_HOLD"
	StoreTransactionStatusExpired StoreTransactionStatus = "EXPIRED"
	StoreTransactionStatusRevoked StoreTransactionStatus = "REVOKED"
)

// StoreTransactionStatusValues lists every StoreTransactionStatus.
var StoreTransactionStatusValues = []StoreTransactionStatus{StoreTransactionStatusActive, StoreTransactionStatusGrace, StoreTransactionStatusOnHold, StoreTransactionStatusExpired, StoreTransactionStatusRevoked}

// EntitlementStatus mirrors EntitlementStatus (packages/core enums/subscription.enum.ts).
//
// SUB-15: state of one granted plan. `ACTIVE` and `GRACE` count; the rest do not.
type EntitlementStatus string

// EntitlementStatus values.
const (
	EntitlementStatusActive  EntitlementStatus = "ACTIVE"
	EntitlementStatusGrace   EntitlementStatus = "GRACE"
	EntitlementStatusExpired EntitlementStatus = "EXPIRED"
	EntitlementStatusRevoked EntitlementStatus = "REVOKED"
)

// EntitlementStatusValues lists every EntitlementStatus.
var EntitlementStatusValues = []EntitlementStatus{EntitlementStatusActive, EntitlementStatusGrace, EntitlementStatusExpired, EntitlementStatusRevoked}

// StoreOfferType mirrors StoreOfferType (packages/core enums/subscription.enum.ts).
//
// SUB-25: how a store transaction was discounted.
type StoreOfferType string

// StoreOfferType values.
const (
	StoreOfferTypeIntroductory StoreOfferType = "INTRODUCTORY"
	StoreOfferTypePromotional  StoreOfferType = "PROMOTIONAL"
	StoreOfferTypeOfferCode    StoreOfferType = "OFFER_CODE"
)

// StoreOfferTypeValues lists every StoreOfferType.
var StoreOfferTypeValues = []StoreOfferType{StoreOfferTypeIntroductory, StoreOfferTypePromotional, StoreOfferTypeOfferCode}

// EntitlementSource mirrors EntitlementSource (packages/core enums/subscription.enum.ts).
//
// SUB-29, SUB-34: what granted an entitlement. Only `STORE` rows have a store transaction.
type EntitlementSource string

// EntitlementSource values.
const (
	EntitlementSourceStore    EntitlementSource = "STORE"
	EntitlementSourcePromo    EntitlementSource = "PROMO"
	EntitlementSourceReferral EntitlementSource = "REFERRAL"
)

// EntitlementSourceValues lists every EntitlementSource.
var EntitlementSourceValues = []EntitlementSource{EntitlementSourceStore, EntitlementSourcePromo, EntitlementSourceReferral}

// ReferralStatus mirrors ReferralStatus (packages/core enums/subscription.enum.ts).
//
// SUB-33: where an invite is on its way to a reward.
type ReferralStatus string

// ReferralStatus values.
const (
	ReferralStatusPending  ReferralStatus = "PENDING"
	ReferralStatusRewarded ReferralStatus = "REWARDED"
	ReferralStatusCapped   ReferralStatus = "CAPPED"
	ReferralStatusRejected ReferralStatus = "REJECTED"
)

// ReferralStatusValues lists every ReferralStatus.
var ReferralStatusValues = []ReferralStatus{ReferralStatusPending, ReferralStatusRewarded, ReferralStatusCapped, ReferralStatusRejected}

// SubscriptionPeriod mirrors SubscriptionPeriod (packages/core enums/subscription.enum.ts).
//
// Billing period of a product, in months.
type SubscriptionPeriod int

// SubscriptionPeriod values.
const (
	SubscriptionPeriodMonth1  SubscriptionPeriod = 1
	SubscriptionPeriodMonth6  SubscriptionPeriod = 6
	SubscriptionPeriodMonth12 SubscriptionPeriod = 12
)

// SubscriptionPeriodValues lists every SubscriptionPeriod.
var SubscriptionPeriodValues = []SubscriptionPeriod{SubscriptionPeriodMonth1, SubscriptionPeriodMonth6, SubscriptionPeriodMonth12}

// ConsumableKind mirrors ConsumableKind (packages/core enums/subscription.enum.ts).
//
// SUB-43: what a consumable pack credits.
type ConsumableKind string

// ConsumableKind values.
const (
	ConsumableKindSuperLikes ConsumableKind = "SUPER_LIKES"
	ConsumableKindBoosts     ConsumableKind = "BOOSTS"
)

// ConsumableKindValues lists every ConsumableKind.
var ConsumableKindValues = []ConsumableKind{ConsumableKindSuperLikes, ConsumableKindBoosts}

// BalanceReason mirrors BalanceReason (packages/core enums/subscription.enum.ts).
//
// SUB-43: why a ledger entry exists.
type BalanceReason string

// BalanceReason values.
const (
	BalanceReasonPurchase BalanceReason = "PURCHASE"
	BalanceReasonSpend    BalanceReason = "SPEND"
	BalanceReasonRestore  BalanceReason = "RESTORE"
	BalanceReasonRefund   BalanceReason = "REFUND"
	BalanceReasonAdjust   BalanceReason = "ADJUST"
)

// BalanceReasonValues lists every BalanceReason.
var BalanceReasonValues = []BalanceReason{BalanceReasonPurchase, BalanceReasonSpend, BalanceReasonRestore, BalanceReasonRefund, BalanceReasonAdjust}

// SuperLikeSource mirrors SuperLikeSource (packages/core enums/subscription.enum.ts).
//
// SUB-45: where a super like came from.
type SuperLikeSource string

// SuperLikeSource values.
const (
	SuperLikeSourcePlan SuperLikeSource = "PLAN"
	SuperLikeSourcePack SuperLikeSource = "PACK"
)

// SuperLikeSourceValues lists every SuperLikeSource.
var SuperLikeSourceValues = []SuperLikeSource{SuperLikeSourcePlan, SuperLikeSourcePack}

// SubscriptionTier mirrors SubscriptionTier (packages/core enums/subscription.enum.ts).
//
// SUB-4: a member's tier is the highest active subscription; `FREE` without one.
type SubscriptionTier string

// SubscriptionTier values.
const (
	SubscriptionTierFree     SubscriptionTier = "FREE"
	SubscriptionTierPlus     SubscriptionTier = "PLUS"
	SubscriptionTierGold     SubscriptionTier = "GOLD"
	SubscriptionTierPlatinum SubscriptionTier = "PLATINUM"
)

// SubscriptionTierValues lists every SubscriptionTier.
var SubscriptionTierValues = []SubscriptionTier{SubscriptionTierFree, SubscriptionTierPlus, SubscriptionTierGold, SubscriptionTierPlatinum}

// PaidFeature mirrors PaidFeature (packages/core enums/subscription.enum.ts).
//
// Paid features the API enforces (P7.3, SUB table "Entitlements"). Not the Prisma `Entitlement`
// model, which is a plan granted to a member.
type PaidFeature string

// PaidFeature values.
const (
	PaidFeatureUnlimitedLikes  PaidFeature = "UNLIMITED_LIKES"
	PaidFeatureRewind          PaidFeature = "REWIND"
	PaidFeatureExtraSuperLikes PaidFeature = "EXTRA_SUPER_LIKES"
	PaidFeatureLikesYou        PaidFeature = "LIKES_YOU"
	PaidFeatureHideAgeDistance PaidFeature = "HIDE_AGE_DISTANCE"
	PaidFeatureIncognito       PaidFeature = "INCOGNITO"
	PaidFeaturePassport        PaidFeature = "PASSPORT"
	PaidFeaturePriorityLikes   PaidFeature = "PRIORITY_LIKES"
	PaidFeatureSentLikes       PaidFeature = "SENT_LIKES"
	PaidFeatureTopPicks        PaidFeature = "TOP_PICKS"
)

// PaidFeatureValues lists every PaidFeature.
var PaidFeatureValues = []PaidFeature{PaidFeatureUnlimitedLikes, PaidFeatureRewind, PaidFeatureExtraSuperLikes, PaidFeatureLikesYou, PaidFeatureHideAgeDistance, PaidFeatureIncognito, PaidFeaturePassport, PaidFeaturePriorityLikes, PaidFeatureSentLikes, PaidFeatureTopPicks}

// QuotaKind mirrors QuotaKind (packages/core enums/subscription.enum.ts).
//
// Counted allowances. `null` quota means unlimited.
type QuotaKind string

// QuotaKind values.
const (
	QuotaKindLikes      QuotaKind = "LIKES"
	QuotaKindSuperLikes QuotaKind = "SUPER_LIKES"
	QuotaKindBoosts     QuotaKind = "BOOSTS"
)

// QuotaKindValues lists every QuotaKind.
var QuotaKindValues = []QuotaKind{QuotaKindLikes, QuotaKindSuperLikes, QuotaKindBoosts}
