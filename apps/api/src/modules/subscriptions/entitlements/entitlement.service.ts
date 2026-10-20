import { Injectable } from '@nestjs/common';
import {
  PaidFeature,
  EntitlementStatus,
  QuotaKind,
  SubscriptionTier,
  TIER_ENTITLEMENTS,
  TIER_QUOTAS,
  TIER_RANK,
} from '@repo/core';
import { CacheService } from '@core/cache/cache.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { ENTITLEMENT_CACHE } from '../subscriptions.constants';

/**
 * SUB-4: what a member's plan grants, computed server-side (P7.3). Swipes,
 * likes-you and anything paid ask through this token.
 */
export const ENTITLEMENT_SERVICE = Symbol('ENTITLEMENT_SERVICE');

export interface EntitlementService {
  planOf(userId: string): Promise<SubscriptionTier>;
  has(userId: string, entitlement: PaidFeature): Promise<boolean>;
  /** Allowance for the member's plan; `null` = unlimited. */
  quota(userId: string, kind: QuotaKind): Promise<number | null>;
}

interface CachedPlan {
  plan: SubscriptionTier;
  /** Epoch ms after which the cached plan may be stale (the plan's own end), or null for free. */
  until: number | null;
}

/** Entitlements read from `entitlements` rows: the highest ACTIVE / GRACE plan that has not ended wins. */
@Injectable()
export class SubscriptionEntitlementService implements EntitlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async planOf(userId: string): Promise<SubscriptionTier> {
    const key = ENTITLEMENT_CACHE.key(userId);
    const cached = await this.cache.get<CachedPlan>(key);
    // SUB-15: expiry is also evaluated at read time, so a cached plan never outlives its end.
    if (cached && (cached.until === null || cached.until > Date.now())) return cached.plan;

    const found = await this.computePlan(userId);
    await this.cache.set(key, found, { ttl: ENTITLEMENT_CACHE.ttlS, tags: [ENTITLEMENT_CACHE.tag(userId)] });
    return found.plan;
  }

  /** The plan straight from the database, bypassing the cache (used to detect started / ended). */
  async planFromDatabase(userId: string): Promise<SubscriptionTier> {
    return (await this.computePlan(userId)).plan;
  }

  invalidate(userId: string): Promise<number> {
    return this.cache.invalidateByTags(ENTITLEMENT_CACHE.tag(userId));
  }

  async has(userId: string, entitlement: PaidFeature): Promise<boolean> {
    return TIER_ENTITLEMENTS[await this.planOf(userId)].includes(entitlement);
  }

  async quota(userId: string, kind: QuotaKind): Promise<number | null> {
    return TIER_QUOTAS[await this.planOf(userId)][kind];
  }

  private async computePlan(userId: string): Promise<CachedPlan> {
    const rows = await this.prisma.entitlement.findMany({
      where: {
        userId,
        status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
        expiresAt: { gt: new Date() },
      },
      select: { plan: true, expiresAt: true },
    });
    let best: CachedPlan = { plan: SubscriptionTier.FREE, until: null };
    for (const row of rows) {
      const plan = row.plan as SubscriptionTier;
      if (TIER_RANK[plan] > TIER_RANK[best.plan]) best = { plan, until: row.expiresAt.getTime() };
    }
    // A lower plan may end first, but the cache only needs to be right until the soonest end of any row.
    const soonest = rows.reduce<number | null>(
      (min, r) => (min === null || r.expiresAt.getTime() < min ? r.expiresAt.getTime() : min),
      null,
    );
    return { plan: best.plan, until: soonest };
  }
}
