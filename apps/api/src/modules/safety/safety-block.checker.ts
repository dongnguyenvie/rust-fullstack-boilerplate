import { Injectable } from '@nestjs/common';
import { PrismaService } from '@core/prisma/prisma.service';
import type { BlockChecker } from '@modules/profiles/block.checker';

/**
 * P2.1, SAF-2: the real `BLOCK_CHECKER`. A pair is blocked when either member
 * blocked the other. Needs only Prisma, so profiles binds it with `useClass`
 * without importing the safety module (which depends on matches, which depends
 * on profiles).
 */
@Injectable()
export class SafetyBlockChecker implements BlockChecker {
  constructor(private readonly prisma: PrismaService) {}

  async blockedAmong(viewerId: string, userIds: string[]): Promise<Set<string>> {
    const ids = [...new Set(userIds)].filter((id) => id !== viewerId);
    if (!ids.length) return new Set();
    const rows = await this.prisma.block.findMany({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: { in: ids } },
          { blockedId: viewerId, blockerId: { in: ids } },
        ],
      },
      select: { blockerId: true, blockedId: true },
    });
    return new Set(rows.map((r) => (r.blockerId === viewerId ? r.blockedId : r.blockerId)));
  }

  /** Everyone `userId` blocked or was blocked by. */
  async blockedIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });
    return [...new Set(rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId)))];
  }

  async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    return (await this.blockedAmong(a, [b])).has(b);
  }
}
