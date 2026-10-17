import { UserFlagType } from '@repo/core';
import { createPrismaMock } from '@test/index';
import type { DiscoveryExclusions } from '@modules/discovery';
import type { SafetyBlockChecker } from '../safety-block.checker';
import type { ContactBlocksService } from '../services/contact-blocks.service';
import { SafetyDiscoveryProvider } from './safety-discovery.provider';

describe('SafetyDiscoveryProvider', () => {
  const prisma = createPrismaMock();
  const exclusions = { register: jest.fn() };
  const checker = { blockedIds: jest.fn() };
  const contacts = { excludedUserIds: jest.fn() };
  const provider = new SafetyDiscoveryProvider(
    prisma,
    exclusions as unknown as DiscoveryExclusions,
    checker as unknown as SafetyBlockChecker,
    contacts as unknown as ContactBlocksService,
  );

  it('registers itself with discovery on start', () => {
    provider.onModuleInit();
    expect(exclusions.register).toHaveBeenCalledWith(provider);
  });

  it('SAF-3, SAF-20, SAF-53: excludes blocked pairs, open auto-hides and contact-blocked members', async () => {
    checker.blockedIds.mockResolvedValue(['blocked']);
    prisma.userFlag.findMany.mockResolvedValue([{ userId: 'hidden' }] as never);
    contacts.excludedUserIds.mockResolvedValue(['contact']);
    await expect(provider.excludedUserIds('viewer')).resolves.toEqual(['blocked', 'hidden', 'contact']);
    expect(checker.blockedIds).toHaveBeenCalledWith('viewer');
    expect(contacts.excludedUserIds).toHaveBeenCalledWith('viewer');
    expect(prisma.userFlag.findMany).toHaveBeenCalledWith({
      where: { type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
      select: { userId: true },
    });
  });
});
