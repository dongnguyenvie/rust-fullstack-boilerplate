import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { PaidFeature, SwipeAction } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { DiscoveryExclusions, type DiscoveryExclusionProvider } from './discovery-exclusion.provider';

/**
 * DIS-91, DIS-93: incognito members who hold `INCOGNITO` stay out of the
 * viewer's deck unless they have a current like or super like on the viewer.
 * A lapsed plan stops applying the stored flag. Likes-you and matches never read this (DIS-92).
 */
@Injectable()
export class IncognitoDiscoveryProvider implements DiscoveryExclusionProvider, OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exclusions: DiscoveryExclusions,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
  ) {}

  onModuleInit() {
    this.exclusions.register(this);
  }

  async excludedUserIds(viewerId: string): Promise<string[]> {
    const likes = [SwipeAction.LIKE, SwipeAction.SUPER_LIKE];
    const rows = await this.prisma.$queryRaw<{ user_id: string }[]>`
      SELECT p.user_id FROM profiles p
      WHERE p.incognito
        AND p.user_id <> ${viewerId}::uuid
        AND NOT EXISTS (
          SELECT 1 FROM swipes s
          WHERE s.swiper_id = p.user_id AND s.target_id = ${viewerId}::uuid AND s.action = ANY(${likes}::text[])
        )`;
    const ids = rows.map((r) => r.user_id);
    const entitled = await Promise.all(ids.map((id) => this.entitlements.has(id, PaidFeature.INCOGNITO)));
    return ids.filter((_, i) => entitled[i]);
  }
}
