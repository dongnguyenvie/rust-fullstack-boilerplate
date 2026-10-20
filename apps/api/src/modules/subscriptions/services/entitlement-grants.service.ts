import { Injectable } from '@nestjs/common';
import { EntitlementSource, EntitlementStatus, SubscriptionTier, DAY_MS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { SubscriptionEntitlementService } from '../entitlements';
import { SubscriptionsService } from '../subscriptions.service';

/** SUB-29, SUB-34: plans granted without a store purchase (promo codes, invite rewards). */
@Injectable()
export class EntitlementGrantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: SubscriptionEntitlementService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  /** New time-limited grant starting now. Returns the entitlement id. */
  async grant(
    userId: string,
    plan: SubscriptionTier,
    days: number,
    source: EntitlementSource,
    tx?: GrantTx,
  ): Promise<string> {
    const before = await this.entitlements.planFromDatabase(userId);
    const now = new Date();
    const client = tx ?? this.prisma;
    const row = await client.entitlement.create({
      data: {
        userId,
        plan,
        source,
        startsAt: now,
        expiresAt: new Date(now.getTime() + days * DAY_MS),
        status: EntitlementStatus.ACTIVE,
      },
    });
    if (!tx) await this.subscriptions.afterChange(userId, before, null, null);
    return row.id;
  }

  /** Called after a grant made inside a transaction has committed. */
  async announce(userId: string, before: SubscriptionTier): Promise<void> {
    await this.subscriptions.afterChange(userId, before, null, null);
  }

  /** Extends the running grant of this source by `days`, or creates one (SUB-34). */
  async extendOrGrant(
    userId: string,
    plan: SubscriptionTier,
    days: number,
    source: EntitlementSource,
  ): Promise<void> {
    const before = await this.entitlements.planFromDatabase(userId);
    const now = new Date();
    const running = await this.prisma.entitlement.findFirst({
      where: { userId, source, plan, status: EntitlementStatus.ACTIVE, expiresAt: { gt: now } },
      orderBy: { expiresAt: 'desc' },
    });
    if (running) {
      await this.prisma.entitlement.update({
        where: { id: running.id },
        data: { expiresAt: new Date(running.expiresAt.getTime() + days * DAY_MS) },
      });
    } else {
      await this.prisma.entitlement.create({
        data: {
          userId,
          plan,
          source,
          startsAt: now,
          expiresAt: new Date(now.getTime() + days * DAY_MS),
          status: EntitlementStatus.ACTIVE,
        },
      });
    }
    await this.subscriptions.afterChange(userId, before, null, null);
  }
}

type GrantTx = Pick<PrismaService, 'entitlement'>;
