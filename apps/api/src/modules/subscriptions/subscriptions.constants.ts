/** Domain events, emitted after commit. Analytics listens (ENG). */
export const SUBSCRIPTION_EVENTS = {
  /** A member went from the free plan to a paid one. */
  started: 'subscription.started',
  /** A member's last paid plan ended (expiry, refund or revoke). */
  ended: 'subscription.ended',
} as const;

export interface SubscriptionEvent {
  userId: string;
  /** `started`: the new plan. `ended`: the plan that ended. */
  plan: string;
  productId: string | null;
  store: string | null;
}

/** Entitlements are cached per member and dropped on every change. */
export const ENTITLEMENT_CACHE = {
  ttlS: 300,
  key: (userId: string) => `entitlements:${userId}`,
  tag: (userId: string) => `entitlements:${userId}`,
} as const;

/** SUB-15: the sweep runs every 15 minutes; the lock keeps several instances from repeating it. */
export const EXPIRY_SWEEP_LOCK = { key: 'subscriptions:expiry-sweep', ttlS: 10 * 60 } as const;

/** SUB-16: where the in-app "update your payment method" banner links. */
export const MANAGEMENT_URLS = {
  APP_STORE: 'https://apps.apple.com/account/subscriptions',
  PLAY_STORE: 'https://play.google.com/store/account/subscriptions',
} as const;

/** SUB-14: the reconciliation runs every 6 hours; the lock keeps several instances from repeating it. */
export const RECONCILE_LOCK = { key: 'subscriptions:reconcile', ttlS: 60 * 60 } as const;

/** SUB-29: failed promo / invite code attempts per member per hour. */
export const CODE_ATTEMPTS = { limit: 10, ttlS: 60 * 60, key: (userId: string) => `subscriptions:code-attempts:${userId}` } as const;

/** SUB-33: the referral settlement job runs hourly; the lock keeps several instances from repeating it. */
export const REFERRAL_LOCK = { key: 'subscriptions:referrals', ttlS: 30 * 60 } as const;

/** SUB-31: no 0/O, 1/I/L look-alikes. */
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 8;
