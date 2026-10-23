import type { PaidFeature, QuotaKind, SubscriptionTier } from '@repo/core';

/**
 * Port (ENG-473), SUB-4: what a member's plan grants, computed server-side (P7.3). Swipes,
 * likes-you, passport and anything paid ask through this token; the subscriptions module's
 * `SubscriptionEntitlementService` implements it and binds the token.
 */
export const ENTITLEMENT_SERVICE = Symbol('ENTITLEMENT_SERVICE');

export interface EntitlementService {
  planOf(userId: string): Promise<SubscriptionTier>;
  has(userId: string, entitlement: PaidFeature): Promise<boolean>;
  /** Allowance for the member's plan; `null` = unlimited. */
  quota(userId: string, kind: QuotaKind): Promise<number | null>;
}
