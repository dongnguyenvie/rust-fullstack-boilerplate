/** Plan quotas, store catalogs and invite numbers shared by api, web and mobile (subscriptions.md). */
import {
  ConsumableKind,
  PaidFeature,
  QuotaKind,
  SubscriptionPeriod,
  SubscriptionTier,
} from '../enums/subscription.enum';

/** SUB entitlements table: which tier grants what. Gold includes everything in Plus (SUB-5). */
export const TIER_ENTITLEMENTS: Record<SubscriptionTier, readonly PaidFeature[]> = {
  [SubscriptionTier.FREE]: [],
  [SubscriptionTier.PLUS]: [
    PaidFeature.UNLIMITED_LIKES,
    PaidFeature.REWIND,
    PaidFeature.EXTRA_SUPER_LIKES,
    PaidFeature.HIDE_AGE_DISTANCE,
    PaidFeature.INCOGNITO,
    PaidFeature.PASSPORT,
  ],
  [SubscriptionTier.GOLD]: [
    PaidFeature.UNLIMITED_LIKES,
    PaidFeature.REWIND,
    PaidFeature.EXTRA_SUPER_LIKES,
    PaidFeature.LIKES_YOU,
    PaidFeature.HIDE_AGE_DISTANCE,
    PaidFeature.INCOGNITO,
    PaidFeature.PASSPORT,
    PaidFeature.TOP_PICKS,
  ],
  [SubscriptionTier.PLATINUM]: [
    PaidFeature.UNLIMITED_LIKES,
    PaidFeature.REWIND,
    PaidFeature.EXTRA_SUPER_LIKES,
    PaidFeature.LIKES_YOU,
    PaidFeature.HIDE_AGE_DISTANCE,
    PaidFeature.INCOGNITO,
    PaidFeature.PASSPORT,
    PaidFeature.PRIORITY_LIKES,
    PaidFeature.SENT_LIKES,
    PaidFeature.TOP_PICKS,
  ],
};

/** SUB-1, SUB-2: allowance per tier; `null` = unlimited. */
export const TIER_QUOTAS: Record<SubscriptionTier, Record<QuotaKind, number | null>> = {
  [SubscriptionTier.FREE]: { [QuotaKind.LIKES]: 50, [QuotaKind.SUPER_LIKES]: 1, [QuotaKind.BOOSTS]: 0 },
  [SubscriptionTier.PLUS]: { [QuotaKind.LIKES]: null, [QuotaKind.SUPER_LIKES]: 5, [QuotaKind.BOOSTS]: 1 },
  [SubscriptionTier.GOLD]: { [QuotaKind.LIKES]: null, [QuotaKind.SUPER_LIKES]: 5, [QuotaKind.BOOSTS]: 1 },
  [SubscriptionTier.PLATINUM]: {
    [QuotaKind.LIKES]: null,
    [QuotaKind.SUPER_LIKES]: 10,
    [QuotaKind.BOOSTS]: 2,
  },
};

/** SUB-34 / SUB-33 / SUB-28: invite and promo numbers shared by api, web and mobile. */
export const INVITE_REWARD_DAYS = 7;
export const INVITE_MAX_REWARDS = 5;
export const INVITE_QUALIFY_DAYS = 7;
export const INVITE_APPLY_WINDOW_DAYS = 7;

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
  product(SubscriptionTier.PLATINUM, SubscriptionPeriod.MONTH_1),
  product(SubscriptionTier.PLATINUM, SubscriptionPeriod.MONTH_6),
  product(SubscriptionTier.PLATINUM, SubscriptionPeriod.MONTH_12),
];

export const subscriptionProductById = (id: string): SubscriptionProductDef | undefined =>
  SUBSCRIPTION_PRODUCTS.find((p) => p.id === id);

/** Higher plan wins when a member has several active entitlements (SUB-4). */
export const TIER_RANK: Record<SubscriptionTier, number> = {
  [SubscriptionTier.FREE]: 0,
  [SubscriptionTier.PLUS]: 1,
  [SubscriptionTier.GOLD]: 2,
  [SubscriptionTier.PLATINUM]: 3,
};

export interface ConsumableProductDef {
  /** Same id on App Store and Google Play (Consumable packs table). */
  id: string;
  kind: ConsumableKind;
  quantity: number;
}

const pack = (kind: ConsumableKind, quantity: number): ConsumableProductDef => ({
  id: `hf_${kind === ConsumableKind.SUPER_LIKES ? 'super_likes' : 'boosts'}_${quantity}`,
  kind,
  quantity,
});

/** SUB-42: consumable catalog. Prices live in the store consoles (SUB-5). */
export const CONSUMABLE_PRODUCTS: readonly ConsumableProductDef[] = [
  pack(ConsumableKind.SUPER_LIKES, 5),
  pack(ConsumableKind.SUPER_LIKES, 15),
  pack(ConsumableKind.SUPER_LIKES, 30),
  pack(ConsumableKind.BOOSTS, 1),
  pack(ConsumableKind.BOOSTS, 5),
  pack(ConsumableKind.BOOSTS, 10),
];

export const consumableProductById = (id: string): ConsumableProductDef | undefined =>
  CONSUMABLE_PRODUCTS.find((p) => p.id === id);

/** SUB-40: how far back `sentLikes` looks. */
export const SENT_LIKES_DAYS = 7;

/** A tier a member can buy (every tier but `FREE`), as the string codegen types and route params carry. */
export type PaidTier = Exclude<`${SubscriptionTier}`, 'FREE'>;

/** `ConsumableKind` as the string codegen types and route params carry. */
export type ConsumableKindValue = `${ConsumableKind}`;

/** Where a member came from to a paywall or upsell: the `entry_point` of the analytics events and the paywall route param. */
export const PAYWALL_ENTRIES = [
  'like_limit',
  'super_like_limit',
  'rewind',
  'likes_you',
  'settings',
  'hide_age_distance',
  'incognito',
  'boost',
  'passport',
  'top_picks',
] as const;
export type PaywallEntry = (typeof PAYWALL_ENTRIES)[number];
