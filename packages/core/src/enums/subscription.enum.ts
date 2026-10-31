/**
 * Tiers, paid features, store products and entitlement states (subscriptions.md SUB-1..17).
 * Stored as strings in the database; the API exposes them as OpenAPI string enums.
 */

/** Where a purchase was made. Real money only goes through the stores (P7). */
export enum SubscriptionStore {
  APP_STORE = 'APP_STORE',
  PLAY_STORE = 'PLAY_STORE',
}

/** The store's environment a transaction was made in. */
export enum StoreEnvironment {
  SANDBOX = 'SANDBOX',
  PRODUCTION = 'PRODUCTION',
}

/** Lifecycle of one store transaction (the subscription as the store reports it). */
export enum StoreTransactionStatus {
  ACTIVE = 'ACTIVE',
  GRACE = 'GRACE',
  /** Billing retry after the grace period; no access. */
  ON_HOLD = 'ON_HOLD',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
}

/** SUB-15: state of one granted plan. `ACTIVE` and `GRACE` count; the rest do not. */
export enum EntitlementStatus {
  ACTIVE = 'ACTIVE',
  GRACE = 'GRACE',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
}

/** SUB-25: how a store transaction was discounted. */
export enum StoreOfferType {
  INTRODUCTORY = 'INTRODUCTORY',
  PROMOTIONAL = 'PROMOTIONAL',
  OFFER_CODE = 'OFFER_CODE',
}

/** SUB-29, SUB-34: what granted an entitlement. Only `STORE` rows have a store transaction. */
export enum EntitlementSource {
  STORE = 'STORE',
  PROMO = 'PROMO',
  REFERRAL = 'REFERRAL',
}

/** SUB-33: where an invite is on its way to a reward. */
export enum ReferralStatus {
  PENDING = 'PENDING',
  REWARDED = 'REWARDED',
  /** The inviter had reached the reward cap. */
  CAPPED = 'CAPPED',
  REJECTED = 'REJECTED',
}

/** Billing period of a product, in months. */
export enum SubscriptionPeriod {
  MONTH_1 = 1,
  MONTH_6 = 6,
  MONTH_12 = 12,
}

/** SUB-43: what a consumable pack credits. */
export enum ConsumableKind {
  SUPER_LIKES = 'SUPER_LIKES',
  BOOSTS = 'BOOSTS',
}

/** SUB-43: why a ledger entry exists. */
export enum BalanceReason {
  PURCHASE = 'PURCHASE',
  SPEND = 'SPEND',
  RESTORE = 'RESTORE',
  REFUND = 'REFUND',
  ADJUST = 'ADJUST',
}

/** SUB-45: where a super like came from. */
export enum SuperLikeSource {
  PLAN = 'PLAN',
  PACK = 'PACK',
}

/** SUB-4: a member's tier is the highest active subscription; `FREE` without one. */
export enum SubscriptionTier {
  FREE = 'FREE',
  PLUS = 'PLUS',
  GOLD = 'GOLD',
  PLATINUM = 'PLATINUM',
}

/**
 * Paid features the API enforces (P7.3, SUB table "Entitlements"). Not the `entitlements`
 * table, which is a plan granted to a member.
 */
export enum PaidFeature {
  UNLIMITED_LIKES = 'UNLIMITED_LIKES',
  REWIND = 'REWIND',
  /** SUB-2: the 5-a-day super like allowance of Plus, Gold and Platinum. */
  EXTRA_SUPER_LIKES = 'EXTRA_SUPER_LIKES',
  /** MAT-28: see who liked me and like back. */
  LIKES_YOU = 'LIKES_YOU',
  /** DIS-85: hide age and / or distance on the public profile. */
  HIDE_AGE_DISTANCE = 'HIDE_AGE_DISTANCE',
  /** DIS-90: only people the member liked see them in Discover. */
  INCOGNITO = 'INCOGNITO',
  /** DIS-110..115: swipe from another city. */
  PASSPORT = 'PASSPORT',
  /** SUB-39: likes sent by a Platinum member are listed first in likes-you. */
  PRIORITY_LIKES = 'PRIORITY_LIKES',
  /** SUB-40: the likes the member sent in the last 7 days. */
  SENT_LIKES = 'SENT_LIKES',
  /** DIS-124: the whole daily Top Picks set, swipeable from the grid (Gold and Platinum). */
  TOP_PICKS = 'TOP_PICKS',
}

/** Counted allowances. `null` quota means unlimited. */
export enum QuotaKind {
  /** Likes per rolling `SWIPE_LIMITS.likeWindowHours` (DIS-30). */
  LIKES = 'LIKES',
  /** Super likes per local day (DIS-40). */
  SUPER_LIKES = 'SUPER_LIKES',
  /** Plan Boosts per local calendar month (DIS-100, SUB-22). */
  BOOSTS = 'BOOSTS',
}
