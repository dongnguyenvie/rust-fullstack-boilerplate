import { Injectable, OnModuleInit } from '@nestjs/common';
import { SwipeAction } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { DiscoveryExclusions, type DiscoveryExclusionProvider } from '@modules/discovery';

/**
 * DIS-3: anyone the viewer swiped (pass, like or super like) leaves their deck
 * until a rewind deletes the swipe. Also feeds the deck boosts: members who
 * liked the viewer (DIS-10) and who super liked them (DIS-42), still unswiped.
 */
@Injectable()
export class SwipesDiscoveryProvider implements DiscoveryExclusionProvider, OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exclusions: DiscoveryExclusions,
  ) {}

  onModuleInit() {
    this.exclusions.register(this);
  }

  async excludedUserIds(viewerId: string): Promise<string[]> {
    const rows = await this.prisma.swipe.findMany({
      where: { swiperId: viewerId },
      select: { targetId: true },
    });
    return rows.map((r) => r.targetId);
  }

  likedViewerIds(viewerId: string): Promise<string[]> {
    return this.unswipedSenders(viewerId, [SwipeAction.LIKE, SwipeAction.SUPER_LIKE]);
  }

  /** Newest super like first (DIS-10). */
  superLikedViewerIds(viewerId: string): Promise<string[]> {
    return this.unswipedSenders(viewerId, [SwipeAction.SUPER_LIKE]);
  }

  private async unswipedSenders(viewerId: string, actions: SwipeAction[]): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ swiper_id: string }[]>`
      SELECT s.swiper_id FROM swipes s
      WHERE s.target_id = ${viewerId}::uuid
        AND s.action = ANY(${actions}::text[])
        AND NOT EXISTS (SELECT 1 FROM swipes back WHERE back.swiper_id = ${viewerId}::uuid AND back.target_id = s.swiper_id)
      ORDER BY s.created_at DESC`;
    return rows.map((r) => r.swiper_id);
  }
}
