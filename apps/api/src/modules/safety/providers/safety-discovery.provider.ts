import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '@core/prisma/prisma.service';
import { DiscoveryExclusions, type DiscoveryExclusionProvider } from '@modules/discovery';
import { SafetyBlockChecker } from '../safety-block.checker';
import { ContactBlocksService } from '../services/contact-blocks.service';
import { UserFlagType } from '../safety.constants';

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
    private readonly contacts: ContactBlocksService,
  ) {}

  onModuleInit() {
    this.exclusions.register(this);
  }

  async excludedUserIds(viewerId: string): Promise<string[]> {
    const [blocked, hidden, byContact] = await Promise.all([
      this.checker.blockedIds(viewerId),
      this.prisma.userFlag.findMany({
        where: { type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
        select: { userId: true },
      }),
      // SAF-51..53: quiet exclusion by phone-book hashes; not a block.
      this.contacts.excludedUserIds(viewerId),
    ]);
    return [...blocked, ...hidden.map((f) => f.userId), ...byContact];
  }
}
