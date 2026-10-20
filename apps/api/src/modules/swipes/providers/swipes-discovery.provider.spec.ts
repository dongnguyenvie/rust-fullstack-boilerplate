import { SwipeAction } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { DiscoveryExclusions } from '@modules/discovery';
import { createPrismaMock, createTestingModule, type PrismaMock } from '@test/index';
import { SwipesDiscoveryProvider } from './swipes-discovery.provider';

describe('SwipesDiscoveryProvider', () => {
  let provider: SwipesDiscoveryProvider;
  let prisma: PrismaMock;
  let exclusions: DiscoveryExclusions;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [SwipesDiscoveryProvider, DiscoveryExclusions],
      [{ token: PrismaService, useValue: prisma }],
    );
    provider = module.get(SwipesDiscoveryProvider);
    exclusions = module.get(DiscoveryExclusions);
    provider.onModuleInit();
  });

  it('DIS-3: everyone the viewer swiped is excluded from the deck', async () => {
    prisma.swipe.findMany.mockResolvedValue([{ targetId: 'a' }, { targetId: 'b' }] as never);
    expect(await exclusions.excludedUserIds('v')).toEqual(['a', 'b']);
    expect(prisma.swipe.findMany).toHaveBeenCalledWith({
      where: { swiperId: 'v' },
      select: { targetId: true },
    });
  });

  it('DIS-10: likedViewerIds are unswiped likers and super likers of the viewer', async () => {
    prisma.$queryRaw.mockResolvedValue([{ swiper_id: 'x' }, { swiper_id: 'y' }] as never);
    expect(await exclusions.likedViewerIds('v')).toEqual(['x', 'y']);
    const sql = prisma.$queryRaw.mock.calls[0]!;
    expect(sql).toContainEqual([SwipeAction.LIKE, SwipeAction.SUPER_LIKE]);
  });

  it('DIS-42: superLikedViewerIds only asks for super likes, newest first', async () => {
    prisma.$queryRaw.mockResolvedValue([{ swiper_id: 'x' }] as never);
    expect(await provider.superLikedViewerIds('v')).toEqual(['x']);
    const [strings, ...values] = prisma.$queryRaw.mock.calls[0]! as unknown as [
      TemplateStringsArray,
      ...unknown[],
    ];
    expect(values).toContainEqual([SwipeAction.SUPER_LIKE]);
    expect(strings.join('?')).toMatch(/ORDER BY s\.created_at DESC/);
    expect(strings.join('?')).toMatch(/NOT EXISTS/);
  });
});
