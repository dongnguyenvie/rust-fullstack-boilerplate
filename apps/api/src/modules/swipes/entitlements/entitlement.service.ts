import { Injectable } from '@nestjs/common';
import { Entitlement, QuotaKind, SubscriptionTier, TIER_ENTITLEMENTS, TIER_QUOTAS } from '@repo/core';

/**
 * SUB-4: what a member's plan grants, computed server-side (P7.3). Swipes,
 * likes-you and anything paid ask through this token. Until subscriptions
 * (M5) binds the real implementation and takes this folder over, every member
 * is on the free plan.
 */
export const ENTITLEMENT_SERVICE = Symbol('ENTITLEMENT_SERVICE');

export interface EntitlementService {
  tier(userId: string): Promise<SubscriptionTier>;
  has(userId: string, entitlement: Entitlement): Promise<boolean>;
  /** Allowance for the member's tier; `null` = unlimited. */
  quota(userId: string, kind: QuotaKind): Promise<number | null>;
}

@Injectable()
export class FreePlanEntitlementService implements EntitlementService {
  async tier(): Promise<SubscriptionTier> {
    return SubscriptionTier.FREE;
  }

  async has(userId: string, entitlement: Entitlement): Promise<boolean> {
    return TIER_ENTITLEMENTS[await this.tier()].includes(entitlement);
  }

  async quota(userId: string, kind: QuotaKind): Promise<number | null> {
    return TIER_QUOTAS[await this.tier()][kind];
  }
}
