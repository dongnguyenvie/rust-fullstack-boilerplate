import { getQueueToken } from '@nestjs/bullmq';
import { DiscoveryErrorCode, MemberStatus, PaidFeature, TOP_PICKS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { DISCOVERY_JOBS, DISCOVERY_QUEUE } from '../jobs/discovery.jobs';
import { LikesBlurService } from '@modules/matches/services/likes-blur.service';
import { PhotosService } from '@modules/photos';
import { ProfilesService } from '@modules/profiles/profiles.service';
import { ENTITLEMENT_SERVICE } from '@modules/subscriptions/entitlements';
import {
  buildPhoto,
  createPrismaMock,
  createQueueFake,
  createRedisServiceFake,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
  type QueueFake,
} from '@test/index';
import * as deckModule from '../deck.query';
import type { TopPicksQueryInput } from '../deck.query';
import { topPicksEmptyKey, TOP_PICKS_EMPTY_TTL_S } from '../discovery.constants';
import { DiscoveryError } from '../discovery.errors';
import { DiscoveryService, type ViewerContext } from '../discovery.service';
import { DiscoveryExclusions } from '../providers/discovery-exclusion.provider';
import { nextRefresh, TopPicksService } from './top-picks.service';

const VIEWER = 'viewer';
const HOUR = 3_600_000;

const context: ViewerContext = {
  viewer: {
    id: VIEWER,
    lat: 10.7,
    lng: 106.7,
    gender: 'WOMAN',
    interestedIn: ['MAN'],
    birthday: new Date('1995-01-01'),
  },
  filters: { maxDistanceKm: 20, ageMin: 20, ageMax: 40 },
  widenWhenEmpty: true,
  interests: ['music'],
  lookingFor: 'LONG_TERM',
  timeZone: 'Asia/Ho_Chi_Minh',
};

describe('TopPicksService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let queue: QueueFake;
  let service: TopPicksService;
  let exclusions: DiscoveryExclusions;
  let unlocked: boolean;
  /** The stored set, as `topPick.findMany` returns it. */
  let stored: { candidateId: string; rank: number }[];
  let photoCount: Record<string, number>;
  let queries: TopPicksQueryInput[];
  const discovery = { viewerContext: jest.fn(async (): Promise<ViewerContext | null> => context) };
  const entitlements = {
    has: jest.fn(async (_id: string, f: PaidFeature) => f === PaidFeature.TOP_PICKS && unlocked),
  };
  const profiles = {
    publicProfiles: jest.fn(
      async (_v: string, ids: string[]) => new Map(ids.map((id) => [id, { userId: id, firstName: id }])),
    ),
  };
  const photos = {
    visiblePhotos: jest.fn(
      async (ids: string[]) =>
        new Map(
          ids.map((id) => [
            id,
            Array.from({ length: photoCount[id] ?? 2 }, () => buildPhoto({ userId: id })),
          ]),
        ),
    ),
  };
  const blur = { previewUrl: jest.fn(async (id: string) => `https://blur/${id}`) };

  beforeEach(async () => {
    useFixedClock();
    unlocked = false;
    stored = [];
    photoCount = {};
    queries = [];
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    await redis.getClient().flushall();
    queue = createQueueFake();
    prisma.topPick.findMany.mockImplementation((async () => stored) as never);
    prisma.user.findMany.mockImplementation((async (args: { where: { id: { in: string[] } } }) =>
      args.where.id.in.map((id) => ({ id }))) as never);
    prisma.$queryRaw.mockResolvedValue([] as never);
    jest.spyOn(deckModule, 'topPicksQuery').mockImplementation((input) => {
      queries.push(input);
      return input as never;
    });
    const module = await createTestingModule(
      [TopPicksService, DiscoveryExclusions],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: DiscoveryService, useValue: discovery },
        { token: ProfilesService, useValue: profiles },
        { token: PhotosService, useValue: photos },
        { token: LikesBlurService, useValue: blur },
        { token: ENTITLEMENT_SERVICE, useValue: entitlements },
        { token: getQueueToken(DISCOVERY_QUEUE), useValue: queue },
      ],
    );
    service = module.get(TopPicksService);
    exclusions = module.get(DiscoveryExclusions);
  });

  afterEach(() => {
    useRealClock();
    jest.restoreAllMocks();
  });

  const set = (...ids: string[]) => ids.map((candidateId, i) => ({ candidateId, rank: i + 1 }));

  describe('onApplicationBootstrap', () => {
    it('DIS-120: schedules the daily run at 04:00 Asia/Ho_Chi_Minh', async () => {
      const upsert = jest.fn(async () => undefined);
      (queue as unknown as { upsertJobScheduler: unknown }).upsertJobScheduler = upsert;
      await service.onApplicationBootstrap();
      expect(upsert).toHaveBeenCalledWith(
        expect.any(String),
        { pattern: `0 ${TOP_PICKS.refreshHour} * * *`, tz: TOP_PICKS.timeZone },
        { name: DISCOVERY_JOBS.topPicks, data: {} },
      );
    });

    it('a Redis outage does not stop the API from starting', async () => {
      (queue as unknown as { upsertJobScheduler: unknown }).upsertJobScheduler = jest.fn(async () => {
        throw new Error('redis down');
      });
      await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
    });
  });

  describe('runDaily (DIS-120)', () => {
    it('fans out batches of 100 recently active members, then drops expired sets', async () => {
      const first = Array.from({ length: 100 }, (_, i) => ({ id: `u${String(i).padStart(3, '0')}` }));
      prisma.user.findMany
        .mockResolvedValueOnce(first as never)
        .mockResolvedValueOnce([{ id: 'u100' }] as never);
      expect(await service.runDaily()).toBe(101);
      const batches = queue.named(DISCOVERY_JOBS.topPicksBatch);
      expect(batches.map((b) => (b.data as { viewerIds: string[] }).viewerIds.length)).toEqual([100, 1]);
      const where = (prisma.user.findMany.mock.calls[0]![0] as { where: Record<string, unknown> }).where;
      expect(where).toMatchObject({
        status: MemberStatus.ACTIVE,
        deletedAt: null,
        onboardingCompletedAt: { not: null },
        lat: { not: null },
        lastActiveAt: { gte: new Date(TEST_NOW.getTime() - 7 * 24 * HOUR) },
      });
      expect(prisma.user.findMany.mock.calls[1]![0]).toMatchObject({ where: { id: { gt: 'u099' } } });
      expect(prisma.topPick.deleteMany).toHaveBeenCalledWith({ where: { expiresAt: { lt: TEST_NOW } } });
    });

    it('enqueues nothing when nobody qualifies', async () => {
      prisma.user.findMany.mockResolvedValueOnce([] as never);
      expect(await service.runDaily()).toBe(0);
      expect(queue.jobs).toHaveLength(0);
    });
  });

  describe('runBatch', () => {
    it('DIS-120: one failing viewer does not fail the batch', async () => {
      discovery.viewerContext
        .mockRejectedValueOnce(new DiscoveryError(DiscoveryErrorCode.LOCATION_REQUIRED))
        .mockResolvedValueOnce(context);
      prisma.$queryRaw.mockResolvedValue([{ id: 'c1', score: 0.5 }] as never);
      expect(await service.runBatch(['bad', 'good'])).toBe(1);
    });
  });

  describe('compute (DIS-120..122)', () => {
    it("replaces the viewer's set with ranked picks that expire after 26 h", async () => {
      prisma.$queryRaw.mockResolvedValue([
        { id: 'c1', score: '0.9' },
        { id: 'c2', score: 0.4 },
      ] as never);
      expect(await service.compute(VIEWER)).toBe(2);
      expect(prisma.topPick.deleteMany).toHaveBeenCalledWith({ where: { viewerId: VIEWER } });
      const expiresAt = new Date(TEST_NOW.getTime() + 26 * HOUR);
      expect(prisma.topPick.createMany).toHaveBeenCalledWith({
        data: [
          { viewerId: VIEWER, candidateId: 'c1', rank: 1, score: 0.9, createdAt: TEST_NOW, expiresAt },
          { viewerId: VIEWER, candidateId: 'c2', rank: 2, score: 0.4, createdAt: TEST_NOW, expiresAt },
        ],
      });
    });

    it("DIS-121: rung 0 of the viewer's own filters, minus excluded members and likers, 10 picks", async () => {
      exclusions.register({
        excludedUserIds: async () => ['swiped'],
        likedViewerIds: async () => ['liker', 'swiped'],
      });
      await service.compute(VIEWER);
      expect(queries[0]).toMatchObject({
        viewer: context.viewer,
        filters: context.filters,
        viewerInterests: ['music'],
        viewerLookingFor: 'LONG_TERM',
        limit: TOP_PICKS.dailySize,
        day: '2026-03-15',
      });
      expect([...queries[0]!.excludeIds].sort()).toEqual(['liker', 'swiped']);
    });

    it('DIS-120: an empty result is remembered for 1 hour', async () => {
      expect(await service.compute(VIEWER)).toBe(0);
      expect(await redis.getClient().ttl(topPicksEmptyKey(VIEWER))).toBe(TOP_PICKS_EMPTY_TTL_S);
    });

    it('a paused viewer has no set', async () => {
      discovery.viewerContext.mockResolvedValueOnce(null);
      expect(await service.compute(VIEWER)).toBe(0);
      expect(prisma.topPick.deleteMany).toHaveBeenCalledWith({ where: { viewerId: VIEWER } });
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('topPicks (DIS-123..125)', () => {
    it('DIS-124, DIS-125: with TOP_PICKS every pick is a full card in rank order', async () => {
      unlocked = true;
      stored = set('a', 'b', 'c');
      const out = await service.topPicks(VIEWER);
      expect(out).toMatchObject({ unlocked: true, total: 3, locked: [], paused: false });
      expect(out.cards.map((c) => c.userId)).toEqual(['a', 'b', 'c']);
      expect(out.cards.every((c) => c.superLikedYou === false)).toBe(true);
    });

    it('DIS-124: without TOP_PICKS only rank 1 is a card; the rest are blurred tiles with no identity', async () => {
      stored = set('a', 'b', 'c');
      const out = await service.topPicks(VIEWER);
      expect(out.cards.map((c) => c.userId)).toEqual(['a']);
      expect(out.locked).toEqual([{ imageUrl: 'https://blur/b' }, { imageUrl: 'https://blur/c' }]);
      expect(out).toMatchObject({ total: 3, unlocked: false });
    });

    it('DIS-124: once the free pick is gone, every remaining pick is locked', async () => {
      stored = set('a', 'b');
      exclusions.register({ excludedUserIds: async () => ['a'] });
      const out = await service.topPicks(VIEWER);
      expect(out.cards).toEqual([]);
      expect(out.locked).toHaveLength(1);
      expect(out.total).toBe(1);
    });

    it('DIS-123: drops swiped / blocked / matched, inactive and under-photographed picks without refilling', async () => {
      unlocked = true;
      stored = set('ok', 'swiped', 'paused', 'onephoto');
      exclusions.register({ excludedUserIds: async () => ['swiped'] });
      prisma.user.findMany.mockResolvedValueOnce([
        { id: 'ok' },
        { id: 'swiped' },
        { id: 'onephoto' },
      ] as never);
      photoCount.onephoto = 1;
      const out = await service.topPicks(VIEWER);
      expect(out.cards.map((c) => c.userId)).toEqual(['ok']);
      expect(out.total).toBe(1);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['ok', 'swiped', 'paused', 'onephoto'] },
          status: MemberStatus.ACTIVE,
          deletedAt: null,
        },
        select: { id: true },
      });
    });

    it('a locked tile whose blur cannot be made has a null image', async () => {
      stored = set('a', 'b');
      blur.previewUrl.mockResolvedValueOnce(null as never);
      const out = await service.topPicks(VIEWER);
      expect(out.locked).toEqual([{ imageUrl: null }]);
      expect(blur.previewUrl).toHaveBeenCalledWith(
        'b',
        expect.objectContaining({ storageKey: 'photos/test.jpg' }),
      );
    });

    it('DIS-120: with no live set, one is computed on the spot', async () => {
      prisma.topPick.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce(set('x') as never);
      prisma.$queryRaw.mockResolvedValue([{ id: 'x', score: 1 }] as never);
      const out = await service.topPicks(VIEWER);
      expect(prisma.topPick.createMany).toHaveBeenCalled();
      expect(out.cards.map((c) => c.userId)).toEqual(['x']);
    });

    it('DIS-120: an empty set remembered within the hour is not recomputed', async () => {
      await redis.getClient().set(topPicksEmptyKey(VIEWER), '1');
      const out = await service.topPicks(VIEWER);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(out).toMatchObject({ cards: [], locked: [], total: 0 });
    });

    it('DIS-120: only live (unexpired) picks are read', async () => {
      stored = set('a');
      await service.topPicks(VIEWER);
      expect(prisma.topPick.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { viewerId: VIEWER, expiresAt: { gt: TEST_NOW } },
          orderBy: { rank: 'asc' },
        }),
      );
    });

    it('DIS-125: a paused viewer gets an empty result', async () => {
      discovery.viewerContext.mockResolvedValueOnce(null);
      expect(await service.topPicks(VIEWER)).toMatchObject({
        cards: [],
        locked: [],
        total: 0,
        paused: true,
        refreshesAt: nextRefresh(TEST_NOW),
      });
    });

    it('DIS-125: onboarding and no location fail as the deck does', async () => {
      discovery.viewerContext.mockRejectedValueOnce(new DiscoveryError(DiscoveryErrorCode.LOCATION_REQUIRED));
      await expect(service.topPicks(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.LOCATION_REQUIRED,
      });
    });
  });

  describe('onPurged', () => {
    it("ACC-61: removes the member's picks and every pick of them", async () => {
      await service.onPurged({ userId: 'u1' } as never);
      expect(prisma.topPick.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ viewerId: 'u1' }, { candidateId: 'u1' }] },
      });
      prisma.topPick.deleteMany.mockRejectedValueOnce(new Error('x'));
      await expect(service.onPurged({ userId: 'u1' } as never)).resolves.toBeUndefined();
    });
  });
});

describe('nextRefresh', () => {
  it('DIS-125: the next 04:00 Asia/Ho_Chi_Minh, later today', () => {
    // 2026-03-15 03:00 in HCM → 04:00 the same day.
    expect(nextRefresh(new Date('2026-03-14T20:00:00.000Z'))).toEqual(new Date('2026-03-14T21:00:00.000Z'));
  });

  it("DIS-125: tomorrow once today's run has passed", () => {
    // 2026-03-15 16:00 in HCM → 04:00 on the 16th.
    expect(nextRefresh(TEST_NOW)).toEqual(new Date('2026-03-15T21:00:00.000Z'));
  });

  it('exactly at 04:00 points to the next day', () => {
    expect(nextRefresh(new Date('2026-03-14T21:00:00.000Z'))).toEqual(new Date('2026-03-15T21:00:00.000Z'));
  });
});
