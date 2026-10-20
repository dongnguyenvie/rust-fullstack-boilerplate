import { PaidFeature } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { ENTITLEMENT_SERVICE } from '@modules/subscriptions/entitlements';
import { createPrismaMock, createTestingModule, type PrismaMock } from '@test/index';
import { DiscoveryExclusions } from './discovery-exclusion.provider';
import { IncognitoDiscoveryProvider } from './incognito-discovery.provider';

describe('IncognitoDiscoveryProvider', () => {
  let prisma: PrismaMock;
  let provider: IncognitoDiscoveryProvider;
  let exclusions: DiscoveryExclusions;
  const entitled = new Set<string>();
  const entitlements = {
    has: jest.fn(async (id: string, f: PaidFeature) => f === PaidFeature.INCOGNITO && entitled.has(id)),
  };

  beforeEach(async () => {
    entitled.clear();
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [IncognitoDiscoveryProvider, DiscoveryExclusions],
      [
        { token: PrismaService, useValue: prisma },
        { token: ENTITLEMENT_SERVICE, useValue: entitlements },
      ],
    );
    provider = module.get(IncognitoDiscoveryProvider);
    exclusions = module.get(DiscoveryExclusions);
  });

  it('registers itself as a deck exclusion (DIS-91)', async () => {
    provider.onModuleInit();
    prisma.$queryRaw.mockResolvedValue([{ user_id: 'inc' }] as never);
    entitled.add('inc');
    expect(await exclusions.excludedUserIds('viewer')).toEqual(['inc']);
  });

  it('DIS-91: hides incognito members who hold INCOGNITO and have no like on the viewer', async () => {
    prisma.$queryRaw.mockResolvedValue([{ user_id: 'a' }, { user_id: 'b' }] as never);
    entitled.add('a');
    entitled.add('b');
    expect(await provider.excludedUserIds('viewer')).toEqual(['a', 'b']);
  });

  it('DIS-93: a lapsed plan stops applying the stored flag', async () => {
    prisma.$queryRaw.mockResolvedValue([{ user_id: 'lapsed' }, { user_id: 'paid' }] as never);
    entitled.add('paid');
    expect(await provider.excludedUserIds('viewer')).toEqual(['paid']);
  });

  it('DIS-91: the query keeps members with a current like on the viewer and never the viewer', async () => {
    prisma.$queryRaw.mockResolvedValue([] as never);
    await provider.excludedUserIds('viewer');
    // Tagged template call: the first argument is the strings array.
    const text = (prisma.$queryRaw.mock.calls[0]![0] as unknown as string[]).join('?');
    expect(text).toContain('p.incognito');
    expect(text).toContain('NOT EXISTS');
    expect(text).toContain('s.target_id = ?::uuid');
    expect(prisma.$queryRaw.mock.calls[0]).toEqual(
      expect.arrayContaining(['viewer', ['LIKE', 'SUPER_LIKE']]),
    );
  });
});
