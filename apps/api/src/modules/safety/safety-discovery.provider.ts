import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '@core/prisma/prisma.service';
import { DiscoveryExclusions, type DiscoveryExclusionProvider } from '@modules/discovery';
import { SafetyBlockChecker } from './safety-block-checker';
import { UserFlagType } from './safety.constants';

/**
 * SAF-3: members blocked either way never appear in the viewer's deck. SAF-20:
 * auto-hidden members appear in nobody's deck, also when they were paused at
 * hide time and unpaused since.
 */
@Injectable()
export class SafetyDiscoveryProvider implements DiscoveryExclusionProvider, OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exclusions: DiscoveryExclusions,
    private readonly checker: SafetyBlockChecker,
  ) {}

  onModuleInit() {
    this.exclusions.register(this);
  }

  async excludedUserIds(viewerId: string): Promise<string[]> {
    const [blocked, hidden] = await Promise.all([
      this.checker.blockedIds(viewerId),
      this.prisma.userFlag.findMany({
        where: { type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
        select: { userId: true },
      }),
    ]);
    return [...blocked, ...hidden.map((f) => f.userId)];
  }
}
