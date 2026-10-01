/**
 * Swipes and plan limits (discovery.md DIS-25..55, subscriptions.md SUB-1..3).
 * Stored as strings in the database and exposed as GraphQL enums by the API.
 */

/** DIS-25: what a member does with a card. */
export enum SwipeAction {
  LIKE = 'LIKE',
  PASS = 'PASS',
  SUPER_LIKE = 'SUPER_LIKE',
}

/** SUB-4: a member's tier is the highest active subscription; `FREE` without one. */
export enum SubscriptionTier {
  FREE = 'FREE',
  PLUS = 'PLUS',
  GOLD = 'GOLD',
  PLATINUM = 'PLATINUM',
}

/** Paid features the API enforces (P7.3, SUB table "Entitlements"). */
export enum Entitlement {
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

/** SUB entitlements table: which tier grants what. Gold includes everything in Plus (SUB-5). */
export const TIER_ENTITLEMENTS: Record<SubscriptionTier, readonly Entitlement[]> = {
  [SubscriptionTier.FREE]: [],
  [SubscriptionTier.PLUS]: [
    Entitlement.UNLIMITED_LIKES,
    Entitlement.REWIND,
    Entitlement.EXTRA_SUPER_LIKES,
    Entitlement.HIDE_AGE_DISTANCE,
    Entitlement.INCOGNITO,
    Entitlement.PASSPORT,
  ],
  [SubscriptionTier.GOLD]: [
    Entitlement.UNLIMITED_LIKES,
    Entitlement.REWIND,
    Entitlement.EXTRA_SUPER_LIKES,
    Entitlement.LIKES_YOU,
    Entitlement.HIDE_AGE_DISTANCE,
    Entitlement.INCOGNITO,
    Entitlement.PASSPORT,
    Entitlement.TOP_PICKS,
  ],
  [SubscriptionTier.PLATINUM]: [
    Entitlement.UNLIMITED_LIKES,
    Entitlement.REWIND,
    Entitlement.EXTRA_SUPER_LIKES,
    Entitlement.LIKES_YOU,
    Entitlement.HIDE_AGE_DISTANCE,
    Entitlement.INCOGNITO,
    Entitlement.PASSPORT,
    Entitlement.PRIORITY_LIKES,
    Entitlement.SENT_LIKES,
    Entitlement.TOP_PICKS,
  ],
};

/** SUB-1, SUB-2: allowance per tier; `null` = unlimited. */
export const TIER_QUOTAS: Record<SubscriptionTier, Record<QuotaKind, number | null>> = {
  [SubscriptionTier.FREE]: { [QuotaKind.LIKES]: 50, [QuotaKind.SUPER_LIKES]: 1, [QuotaKind.BOOSTS]: 0 },
  [SubscriptionTier.PLUS]: { [QuotaKind.LIKES]: null, [QuotaKind.SUPER_LIKES]: 5, [QuotaKind.BOOSTS]: 1 },
  [SubscriptionTier.GOLD]: { [QuotaKind.LIKES]: null, [QuotaKind.SUPER_LIKES]: 5, [QuotaKind.BOOSTS]: 1 },
  [SubscriptionTier.PLATINUM]: { [QuotaKind.LIKES]: null, [QuotaKind.SUPER_LIKES]: 10, [QuotaKind.BOOSTS]: 2 },
};

/** DIS-102: where a spent Boost came from. `PACK` is spent from the purchased balance (SUB-44). */
export enum BoostSource {
  PLAN = 'PLAN',
  PACK = 'PACK',
}

/** DIS-101, DIS-103: how long a Boost runs and how much of a deck page it may lead. */
export const BOOST_RULES = {
  durationMinutes: 30,
  /** Share of a page (rounded down, min 1) that boosted members may lead. */
  pageShare: 0.3,
} as const;

/** DIS-30..33: windows and the anti-bot cap that applies to every tier. */
export const SWIPE_LIMITS = {
  /** DIS-30: the free like limit is per rolling window of this length. */
  likeWindowHours: 12,
  /** DIS-33: likes + super likes per rolling 24 h, any tier. */
  antiBotSendsPerDay: 1000,
  antiBotWindowHours: 24,
} as const;
