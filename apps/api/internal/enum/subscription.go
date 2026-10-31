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
// SUB-29: what granted an entitlement. Only the store grants one here; a fork adds its own sources.
type EntitlementSource string

// EntitlementSource values.
const (
	EntitlementSourceStore EntitlementSource = "STORE"
)

// EntitlementSourceValues lists every EntitlementSource.
var EntitlementSourceValues = []EntitlementSource{EntitlementSourceStore}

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

// SubscriptionTier mirrors SubscriptionTier (packages/core enums/subscription.enum.ts).
//
// SUB-4: a member's tier is the highest active subscription; `FREE` without one.
type SubscriptionTier string

// SubscriptionTier values.
const (
	SubscriptionTierFree    SubscriptionTier = "FREE"
	SubscriptionTierPremium SubscriptionTier = "PREMIUM"
)

// SubscriptionTierValues lists every SubscriptionTier.
var SubscriptionTierValues = []SubscriptionTier{SubscriptionTierFree, SubscriptionTierPremium}

// PaidFeature mirrors PaidFeature (packages/core enums/subscription.enum.ts).
//
// Paid features the API enforces (SUB table "Entitlements"). Not the `entitlements` table, which
// is a plan granted to a member.
type PaidFeature string

// PaidFeature values.
const (
	PaidFeaturePremium PaidFeature = "PREMIUM"
	// PaidFeaturePassport is still read by users' passport code; TODO(BP-1.8): drop with it.
	PaidFeaturePassport PaidFeature = "PASSPORT"
)

// PaidFeatureValues lists every PaidFeature.
var PaidFeatureValues = []PaidFeature{PaidFeaturePremium, PaidFeaturePassport}
