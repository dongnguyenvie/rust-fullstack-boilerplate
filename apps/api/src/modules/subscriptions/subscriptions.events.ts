/** Domain events, emitted after commit. Analytics listens (ENG). */
export const SUBSCRIPTION_EVENTS = {
  /** A member went from the free plan to a paid one. */
  started: 'subscriptions.started',
  /** A member's last paid plan ended (expiry, refund or revoke). */
  ended: 'subscriptions.ended',
} as const;

export interface SubscriptionEvent {
  userId: string;
  /** `started`: the new plan. `ended`: the plan that ended. */
  plan: string;
  productId: string | null;
  store: string | null;
}
