import { DiscoveryErrorCode, MemberStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { ProfilesService } from '@modules/profiles/profiles.service';
import { PassportService } from '@modules/users/passport';
import {
  buildUser,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import * as deckModule from './deck.query';
import type { DeckQueryInput } from './deck.query';
import { decodeCursor, encodeCursor } from './discovery.cursor';
import { exploreServedKey, servedKey, SERVED_TTL_S } from './discovery.constants';
import { buildLadder, DiscoveryService } from './discovery.service';
import { DiscoveryExclusions } from './providers/discovery-exclusion.provider';
import { BoostService } from './services/boost.service';

interface Candidate {
  id: string;
  km: number;
  boosted?: boolean;
}

const VIEWER = 'viewer';

describe('DiscoveryService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let service: DiscoveryService;
  let exclusions: DiscoveryExclusions;
  /** The fake database: `$queryRaw` answers each deck query from this pool with the rung's distance. */
  let pool: Candidate[];
  /** Ids `publicProfiles` drops (blocked pair). */
  let hidden: Set<string>;
  let queries: DeckQueryInput[];
  let settings: { maxDistanceKm: number; ageMin: number; ageMax: number; widenWhenEmpty: boolean };
  const passports = { applied: jest.fn(async () => new Map<string, { lat: number; lng: number }>()) };
  const boosts = { recordViews: jest.fn(async () => undefined) };
  const profiles = {
    myDiscoverySettings: jest.fn(async () => settings),
    publicProfiles: jest.fn(async (_viewer: string, ids: string[]) => {
      const map = new Map<string, Record<string, unknown>>();
      for (const id of ids) if (!hidden.has(id)) map.set(id, { userId: id, firstName: id, distanceKm: 3 });
      return map;
    }),
  };

  async function build(redisService: RedisService = createRedisServiceFake()) {
    redis = redisService;
    const module = await createTestingModule(
      [DiscoveryService, DiscoveryExclusions],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: ProfilesService, useValue: profiles },
        { token: BoostService, useValue: boosts },
        { token: PassportService, useValue: passports },
      ],
    );
    service = module.get(DiscoveryService);
    exclusions = module.get(DiscoveryExclusions);
  }

  beforeEach(async () => {
    useFixedClock();
    pool = [];
    hidden = new Set();
    queries = [];
    settings = { maxDistanceKm: 10, ageMin: 20, ageMax: 40, widenWhenEmpty: false };
    prisma = createPrismaMock();
    prisma.user.findUnique.mockResolvedValue(buildUser({ id: VIEWER }) as never);
    prisma.profile.findUnique.mockResolvedValue({ interests: ['music'], lookingFor: 'LONG_TERM' } as never);
    jest.spyOn(deckModule, 'deckQuery').mockImplementation((input) => {
      queries.push(input);
      return input as never;
    });
    prisma.$queryRaw.mockImplementation((async (input: DeckQueryInput) =>
      pool
        .filter((c) => !input.excludeIds.includes(c.id) && c.km <= input.filters.maxDistanceKm)
        .slice(0, input.limit)
        .map((c, i) => ({ id: c.id, distance_km: c.km, boosted: !!c.boosted, boost_rank: i + 1 }))) as never);
    await build();
    // ioredis-mock instances share one store per host, so start each test empty.
    await redis.getClient().flushall();
  });

  afterEach(() => {
    useRealClock();
    jest.restoreAllMocks();
  });

  const ids = (n: number, km = 1, prefix = 'c') =>
    Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, km }));

  describe('who can ask (DIS-1, DIS-24)', () => {
    it('DIS-1: an unknown or onboarding member gets ONBOARDING_REQUIRED', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.deck(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status: MemberStatus.ONBOARDING }) as never);
      await expect(service.deck(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
    });

    it('DIS-1: a member without gender or birthday has not finished onboarding', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ gender: null }) as never);
      await expect(service.deck(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
      prisma.user.findUnique.mockResolvedValueOnce(buildUser({ birthday: null }) as never);
      await expect(service.deck(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
    });

    it('DIS-24: no stored location → LOCATION_REQUIRED', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ lat: null, lng: null }) as never);
      await expect(service.deck(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.LOCATION_REQUIRED,
      });
    });

    it('DIS-1, PRO-61: a paused member gets an empty deck with paused: true', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.PAUSED }) as never);
      pool = ids(3);
      expect(await service.deck(VIEWER)).toMatchObject({
        cards: [],
        paused: true,
        exhausted: true,
        pageInfo: { hasNextPage: false },
      });
      expect(queries).toHaveLength(0);
    });
  });

  describe('deck', () => {
    it("DIS-4: queries with the viewer's own filters, gender and birthday", async () => {
      pool = ids(10);
      await service.deck(VIEWER);
      expect(queries[0]).toMatchObject({
        viewer: { id: VIEWER, lat: 10.7769, lng: 106.7009, gender: 'WOMAN', interestedIn: ['MAN'] },
        filters: { maxDistanceKm: 10, ageMin: 20, ageMax: 40 },
        where: undefined,
      });
    });

    it('DIS-113: a passporting viewer is placed at the passport city', async () => {
      passports.applied.mockResolvedValueOnce(new Map([[VIEWER, { lat: 21.03, lng: 105.85 }]]));
      await service.deck(VIEWER);
      expect(queries[0]!.viewer).toMatchObject({ lat: 21.03, lng: 105.85 });
    });

    it('DIS-12: a full page carries an end cursor with the widen step and the local jitter day', async () => {
      pool = ids(12);
      const page = await service.deck(VIEWER);
      expect(page.cards).toHaveLength(10);
      expect(page).toMatchObject({
        exhausted: false,
        widened: null,
        paused: false,
        pageInfo: { hasNextPage: true },
      });
      expect(decodeCursor(page.pageInfo.endCursor)).toEqual({ step: 0, day: '2026-03-15' });
      expect(queries[0]!.day).toBe('2026-03-15');
    });

    it("DIS-12: the jitter day follows the viewer's zone (ENG-89)", async () => {
      useFixedClock('2026-03-15T20:00:00.000Z'); // already 03:00 on the 16th in Ho Chi Minh City
      await service.deck(VIEWER);
      expect(queries[0]!.day).toBe('2026-03-16');
    });

    it('DIS-12: `first` defaults to 10 and is capped at 40', async () => {
      await service.deck(VIEWER, 0);
      expect(queries[0]!.limit).toBe(15);
      await service.deck(VIEWER, 100);
      expect(queries[1]!.limit).toBe(45);
      pool = ids(50);
      expect((await service.deck(VIEWER, 100)).cards).toHaveLength(40);
    });

    it('DIS-23: fewer cards than asked → exhausted, no next page', async () => {
      pool = ids(3);
      const page = await service.deck(VIEWER);
      expect(page).toMatchObject({ exhausted: true, pageInfo: { hasNextPage: false, endCursor: null } });
      expect(page.cards.map((c) => c.userId)).toEqual(['c0', 'c1', 'c2']);
    });

    it('DIS-3: excluded ids from every provider are passed to the query', async () => {
      exclusions.register({ excludedUserIds: async () => ['swiped', 'blocked'] });
      await service.deck(VIEWER);
      expect(queries[0]!.excludeIds).toEqual(expect.arrayContaining(['swiped', 'blocked']));
    });

    it('DIS-10, DIS-42: likers and super likers go to the query; super likers carry superLikedYou', async () => {
      exclusions.register({
        excludedUserIds: async () => [],
        likedViewerIds: async () => ['c1', 'c2'],
        superLikedViewerIds: async () => ['c2'],
      });
      pool = ids(3);
      const page = await service.deck(VIEWER);
      expect(queries[0]).toMatchObject({ likedYouIds: ['c1', 'c2'], superLikedYouIds: ['c2'] });
      expect(page.cards.find((c) => c.userId === 'c2')!.superLikedYou).toBe(true);
      expect(page.cards.find((c) => c.userId === 'c1')!.superLikedYou).toBe(false);
    });

    it('DIS-103: boosted members may lead at most 30 % of a page (min 1)', async () => {
      await service.deck(VIEWER, 10);
      expect(queries[0]!.boostedCap).toBe(3);
      await service.deck(VIEWER, 2);
      expect(queries[1]!.boostedCap).toBe(1);
    });

    it('P2.5: rows dropped as blocked pairs are replaced by querying again', async () => {
      pool = ids(20);
      hidden = new Set(['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11']);
      const page = await service.deck(VIEWER, 5);
      expect(page.cards.map((c) => c.userId)).toEqual(['c12', 'c13', 'c14', 'c15', 'c16']);
      expect(queries.length).toBeGreaterThan(1);
      expect(queries[1]!.excludeIds).toEqual(expect.arrayContaining(['c0', 'c9']));
    });

    it('DIS-104: every served card counts a view on its Boost', async () => {
      pool = ids(2);
      await service.deck(VIEWER);
      expect(boosts.recordViews).toHaveBeenCalledWith(['c0', 'c1']);
    });
  });

  describe('served ids (DIS-11)', () => {
    it('remembers served ids for 30 minutes', async () => {
      pool = ids(2);
      await service.deck(VIEWER);
      const client = redis.getClient();
      expect((await client.smembers(servedKey(VIEWER))).sort()).toEqual(['c0', 'c1']);
      expect(await client.ttl(servedKey(VIEWER))).toBe(SERVED_TTL_S);
    });

    it('a page fetched with a cursor skips ids already served', async () => {
      await redis.getClient().sadd(servedKey(VIEWER), 'c0', 'c1');
      pool = ids(4);
      const page = await service.deck(VIEWER, 10, encodeCursor({ step: 0, day: '2026-03-15' }));
      expect(page.cards.map((c) => c.userId)).toEqual(['c2', 'c3']);
      expect(page.pageInfo.hasPreviousPage).toBe(true);
    });

    it('a first page (no cursor) clears the served set, so a relaunch never empties the deck', async () => {
      await redis.getClient().sadd(servedKey(VIEWER), 'c0', 'c1');
      pool = ids(2);
      const page = await service.deck(VIEWER);
      expect(page.cards.map((c) => c.userId)).toEqual(['c0', 'c1']);
    });

    it('DIS-12: the cursor keeps its jitter day and widen step', async () => {
      settings.widenWhenEmpty = true;
      await service.deck(VIEWER, 10, encodeCursor({ step: 1, day: '2026-03-01' }));
      expect(queries[0]).toMatchObject({ day: '2026-03-01', filters: { maxDistanceKm: 15 } });
    });

    it('a step past the ladder is clamped to its last rung', async () => {
      await service.deck(VIEWER, 10, encodeCursor({ step: 9, day: '2026-03-01' }));
      expect(queries[0]!.filters.maxDistanceKm).toBe(10);
    });

    it('a Redis outage never fails the deck', async () => {
      const broken = {
        getClient: () => {
          throw new Error('redis down');
        },
      } as unknown as RedisService;
      await build(broken);
      pool = ids(2);
      await expect(
        service.deck(VIEWER, 10, encodeCursor({ step: 0, day: '2026-03-15' })),
      ).resolves.toMatchObject({ cards: [{ userId: 'c0' }, { userId: 'c1' }] });
      await expect(service.deck(VIEWER)).resolves.toMatchObject({ exhausted: true });
    });
  });

  describe('auto-widen (DIS-20..23)', () => {
    it('DIS-20, DIS-22: tops the page up with wider distance and flags it', async () => {
      settings.widenWhenEmpty = true;
      pool = [...ids(2, 5, 'near'), ...ids(3, 18, 'far')];
      const page = await service.deck(VIEWER, 4);
      expect(page.cards.map((c) => c.userId)).toEqual(['near0', 'near1', 'far0', 'far1']);
      expect(page.widened).toEqual({ distance: true, age: false });
      expect(decodeCursor(page.pageInfo.endCursor)!.step).toBe(2);
    });

    it('DIS-20: reaches the age step at the 160 km cap', async () => {
      settings.widenWhenEmpty = true;
      pool = ids(1, 500);
      const page = await service.deck(VIEWER, 4);
      expect(queries.map((q) => q.filters)).toContainEqual({ maxDistanceKm: 160, ageMin: 18, ageMax: 42 });
      expect(page).toMatchObject({ exhausted: true, cards: [], widened: null });
    });

    it('DIS-21: never widens when widenWhenEmpty is off', async () => {
      pool = ids(3, 18);
      const page = await service.deck(VIEWER, 4);
      expect(page).toMatchObject({ cards: [], exhausted: true, widened: null });
      expect(new Set(queries.map((q) => q.filters.maxDistanceKm))).toEqual(new Set([10]));
    });

    it('DIS-22: a page served from the own filters is not flagged', async () => {
      settings.widenWhenEmpty = true;
      pool = ids(4, 5);
      expect((await service.deck(VIEWER, 4)).widened).toBeNull();
    });
  });

  describe('exploreDeck (DIS-131)', () => {
    it('unknown theme → THEME_NOT_FOUND', async () => {
      await expect(service.exploreDeck(VIEWER, 'nope')).rejects.toMatchObject({
        code: DiscoveryErrorCode.THEME_NOT_FOUND,
      });
    });

    it("adds the theme's condition and keeps served ids per theme", async () => {
      pool = ids(2);
      await service.exploreDeck(VIEWER, 'long_term');
      expect(queries[0]!.where).toBeDefined();
      expect(await redis.getClient().smembers(exploreServedKey(VIEWER, 'long_term'))).toHaveLength(2);
      expect(await redis.getClient().smembers(servedKey(VIEWER))).toHaveLength(0);
    });
  });

  describe('myCardPreview (PRO-40)', () => {
    it('reads "1 km away" and never super liked', async () => {
      expect(await service.myCardPreview(VIEWER)).toMatchObject({
        userId: VIEWER,
        distanceKm: 1,
        superLikedYou: false,
      });
    });

    it('DIS-86, DIS-114: no distance where other viewers get none', async () => {
      profiles.publicProfiles.mockResolvedValueOnce(
        new Map([[VIEWER, { userId: VIEWER, distanceKm: null }]]),
      );
      expect((await service.myCardPreview(VIEWER)).distanceKm).toBeNull();
    });

    it('a member without a public profile gets ONBOARDING_REQUIRED', async () => {
      hidden.add(VIEWER);
      await expect(service.myCardPreview(VIEWER)).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
    });
  });
});

describe('buildLadder', () => {
  const base = { maxDistanceKm: 25, ageMin: 25, ageMax: 35 };

  it('DIS-21: without widenWhenEmpty only the own filters', () => {
    expect(buildLadder(base, false)).toEqual([{ filters: base, distance: false, age: false }]);
  });

  it('DIS-20: distance × 1.5, × 2, × 3, then 160 km, then age ±2 at the cap', () => {
    expect(buildLadder(base, true)).toEqual([
      { filters: base, distance: false, age: false },
      { filters: { ...base, maxDistanceKm: 38 }, distance: true, age: false },
      { filters: { ...base, maxDistanceKm: 50 }, distance: true, age: false },
      { filters: { ...base, maxDistanceKm: 75 }, distance: true, age: false },
      { filters: { ...base, maxDistanceKm: 160 }, distance: true, age: false },
      { filters: { maxDistanceKm: 160, ageMin: 23, ageMax: 37 }, distance: true, age: true },
    ]);
  });

  it('DIS-20: steps are clamped to 160 km and deduplicated', () => {
    const ladder = buildLadder({ maxDistanceKm: 100, ageMin: 25, ageMax: 35 }, true);
    expect(ladder.map((r) => r.filters.maxDistanceKm)).toEqual([100, 150, 160, 160]);
  });

  it('DIS-20: age clamps to 18 and 80 stays open-ended', () => {
    const ladder = buildLadder({ maxDistanceKm: 160, ageMin: 19, ageMax: 80 }, true);
    expect(ladder).toEqual([
      { filters: { maxDistanceKm: 160, ageMin: 19, ageMax: 80 }, distance: false, age: false },
      { filters: { maxDistanceKm: 160, ageMin: 18, ageMax: 80 }, distance: false, age: true },
    ]);
  });

  it('DIS-20: nothing to widen at the cap with the full age range', () => {
    expect(buildLadder({ maxDistanceKm: 160, ageMin: 18, ageMax: 80 }, true)).toHaveLength(1);
  });

  it('DIS-20: ageMax + 2 is clamped to 80', () => {
    expect(buildLadder({ maxDistanceKm: 160, ageMin: 30, ageMax: 79 }, true)[1]!.filters.ageMax).toBe(80);
  });
});
