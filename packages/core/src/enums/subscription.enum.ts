import { SubscriptionTier } from './swipe.enum';

/**
 * Store products and entitlement states (subscriptions.md SUB-6..17).
 * Stored as strings in the database; the API exposes them as GraphQL enums.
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

/** SUB-34 / SUB-33 / SUB-28: invite and promo numbers shared by api, web and mobile. */
export const INVITE_REWARD_DAYS = 7;
export const INVITE_MAX_REWARDS = 5;
export const INVITE_QUALIFY_DAYS = 7;
export const INVITE_APPLY_WINDOW_DAYS = 7;

/** Billing period of a product, in months. */
export enum SubscriptionPeriod {
  MONTH_1 = 1,
  MONTH_6 = 6,
  MONTH_12 = 12,
}

export interface SubscriptionProductDef {
  /** Same id on App Store and Google Play (Products table). */
  id: string;
  tier: Exclude<SubscriptionTier, SubscriptionTier.FREE>;
  periodMonths: SubscriptionPeriod;
}

const product = (
  tier: SubscriptionProductDef['tier'],
  periodMonths: SubscriptionPeriod,
): SubscriptionProductDef => ({ id: `hf_${tier.toLowerCase()}_${periodMonths}m`, tier, periodMonths });

/** Store product catalog. Prices live in the store consoles (SUB-5). */
export const SUBSCRIPTION_PRODUCTS: readonly SubscriptionProductDef[] = [
  product(SubscriptionTier.PLUS, SubscriptionPeriod.MONTH_1),
  product(SubscriptionTier.PLUS, SubscriptionPeriod.MONTH_6),
  product(SubscriptionTier.PLUS, SubscriptionPeriod.MONTH_12),
  product(SubscriptionTier.GOLD, SubscriptionPeriod.MONTH_1),
  product(SubscriptionTier.GOLD, SubscriptionPeriod.MONTH_6),
  product(SubscriptionTier.GOLD, SubscriptionPeriod.MONTH_12),
];

export const subscriptionProductById = (id: string): SubscriptionProductDef | undefined =>
  SUBSCRIPTION_PRODUCTS.find((p) => p.id === id);

/** Higher plan wins when a member has several active entitlements (SUB-4). */
export const TIER_RANK: Record<SubscriptionTier, number> = {
  [SubscriptionTier.FREE]: 0,
  [SubscriptionTier.PLUS]: 1,
  [SubscriptionTier.GOLD]: 2,
};
