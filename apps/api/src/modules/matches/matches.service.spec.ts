import { MatchErrorCode, PaidFeature } from '@repo/core';
import type { Match } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { PubSubService } from '@core/graphql/pubsub.service';
import { DiscoveryExclusions } from '@modules/discovery';
import { BLOCK_CHECKER, ProfilesService } from '@modules/profiles';
import { LikesBlurService, PhotosService } from '@modules/photos';
import { ENTITLEMENT_SERVICE } from '@core/entitlements/entitlement.port';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { tryDecodeCursor } from '@shared/pagination/cursor';
import {
  buildMatch,
  createEventsSpy,
  createPrismaMock,
  createPubSubFake,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { LIKES_YOU_PREVIEW_COUNT, MATCH_EXPIRY, MatchEndedReason } from './matches.constants';
import { MATCH_EVENTS, MATCH_TOPICS } from './matches.events';
import { MatchError } from './matches.errors';
import { MatchesService } from './matches.service';
import { LikesYouService } from './services/likes-you.service';
import { MatchCreationService } from './services/match-creation.service';
import { MatchReaderService } from './services/match-reader.service';
import { canExtend, orderedPair } from './utils/matches.util';

type Profile = { userId: string };

/** Ordered pair of fresh ids: `[low, high]`. */
const pair = () => [uuid(), uuid()].sort() as [string, string];

const liker = (
  o: Partial<{ swiper_id: string; is_super: boolean; is_priority: boolean; liked_at: Date }> = {},
) => ({
  swiper_id: uuid(),
  is_super: false,
  is_priority: false,
  liked_at: TEST_NOW,
  ...o,
});

async function expectCode(promise: Promise<unknown>, code: MatchErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(MatchError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe('MatchesService', () => {
  let service: MatchesService;
  let reader: MatchReaderService;
  let creator: MatchCreationService;
  let likes: LikesYouService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  let pubsub: ReturnType<typeof createPubSubFake>;
  let blocked: Set<string>;
  let hidden: Set<string>;
  let unlocked: boolean;
  let exclusions: DiscoveryExclusions;
  const profiles = {
    publicProfiles: jest.fn(async (_viewer: string, ids: string[]) => {
      const map = new Map<string, Profile>();
      for (const id of ids) if (!hidden.has(id)) map.set(id, { userId: id });
      return map;
    }),
  };
  const photos = { visiblePhotos: jest.fn() };
  const blur = { previewUrl: jest.fn(async (userId: string) => `https://blur/${userId}`) };
  const blocks = {
    blockedAmong: jest.fn(
      async (_viewer: string, ids: string[]) => new Set(ids.filter((id) => blocked.has(id))),
    ),
  };
  const entitlements = { has: jest.fn(async () => unlocked), quota: jest.fn(), planOf: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    events = createEventsSpy();
    pubsub = createPubSubFake();
    exclusions = new DiscoveryExclusions();
    blocked = new Set();
    hidden = new Set();
    unlocked = false;
    photos.visiblePhotos.mockResolvedValue(new Map());
    const module = await createTestingModule(
      [MatchesService, MatchReaderService, MatchCreationService, LikesYouService],
      [
        { token: PrismaService, useValue: prisma },
        { token: EventEmitter2, useValue: events },
        { token: PubSubService, useValue: pubsub },
        { token: ProfilesService, useValue: profiles },
        { token: PhotosService, useValue: photos },
        { token: LikesBlurService, useValue: blur },
        { token: DiscoveryExclusions, useValue: exclusions },
        { token: BLOCK_CHECKER, useValue: blocks },
        { token: ENTITLEMENT_SERVICE, useValue: entitlements },
      ],
    );
    service = module.get(MatchesService);
    reader = module.get(MatchReaderService);
    creator = module.get(MatchCreationService);
    likes = module.get(LikesYouService);
  });

  afterEach(useRealClock);

  describe('orderedPair / canExtend', () => {
    it('MAT-2: stores the pair as low < high whatever the swipe direction', () => {
      expect(orderedPair('b', 'a')).toEqual({ low: 'a', high: 'b' });
      expect(orderedPair('a', 'b')).toEqual({ low: 'a', high: 'b' });
    });

    it('MAT-64: a match can be extended once, while active and before it is due', () => {
      const future = new Date(TEST_NOW.getTime() + 1000);
      expect(canExtend(buildMatch({ expiresAt: future }), TEST_NOW)).toBe(true);
      expect(canExtend(buildMatch({ expiresAt: null }), TEST_NOW)).toBe(false);
      expect(canExtend(buildMatch({ expiresAt: future, extendedAt: TEST_NOW }), TEST_NOW)).toBe(false);
      expect(canExtend(buildMatch({ expiresAt: TEST_NOW }), TEST_NOW)).toBe(false);
      expect(canExtend(buildMatch({ expiresAt: future, unmatchedAt: TEST_NOW }), TEST_NOW)).toBe(false);
    });
  });

  describe('onModuleInit', () => {
    it('DIS-3, MAT-6: excludes everyone the viewer ever matched, ended matches included', async () => {
      service.onModuleInit();
      const [low, high] = pair();
      prisma.match.findMany.mockResolvedValue([
        buildMatch({ userLowId: low, userHighId: high, unmatchedAt: TEST_NOW }),
      ] as never);
      expect(await exclusions.excludedUserIds(low)).toEqual([high]);
      expect(await exclusions.excludedUserIds(high)).toEqual([low]);
      expect(prisma.match.findMany.mock.calls[0]![0]!.where).not.toHaveProperty('unmatchedAt');
    });
  });

  describe('createIfMutual', () => {
    const [low, high] = pair();

    it('MAT-1: no reverse like means no match', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      expect(await creator.createIfMutual(prisma, low, high, false)).toBeNull();
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1); // MAT-3: pair lock first
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('MAT-1, P2.4: a blocked pair never matches', async () => {
      blocked.add(high);
      prisma.$queryRaw.mockResolvedValueOnce([{ is_super: false }]);
      expect(await creator.createIfMutual(prisma, low, high, false)).toBeNull();
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('MAT-1, MAT-2: a mutual like inserts the match; the second swiper is recorded as such', async () => {
      const row = buildMatch({ userLowId: low, userHighId: high, seenByHighAt: TEST_NOW });
      prisma.$queryRaw.mockResolvedValueOnce([{ is_super: false }]).mockResolvedValueOnce([row]);
      const creation = await creator.createIfMutual(prisma, high, low, false);
      expect(creation).toEqual({ match: row, created: true, secondSwiperId: high, firstSwiperId: low });
      expect(prisma.match.findUnique).not.toHaveBeenCalled();
    });

    it('MAT-3: the insert loses the race and returns the existing row, not created', async () => {
      const row = buildMatch({ userLowId: low, userHighId: high });
      prisma.$queryRaw.mockResolvedValueOnce([{ is_super: false }]).mockResolvedValueOnce([]);
      prisma.match.findUnique.mockResolvedValue(row);
      const creation = await creator.createIfMutual(prisma, low, high, false);
      expect(creation).toMatchObject({ match: row, created: false });
      expect(prisma.match.findUnique).toHaveBeenCalledWith({
        where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
      });
    });

    it('MAT-6: a pair whose match ended never matches again', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ is_super: true }]).mockResolvedValueOnce([]);
      prisma.match.findUnique.mockResolvedValue(
        buildMatch({ userLowId: low, userHighId: high, unmatchedAt: TEST_NOW }),
      );
      expect(await creator.createIfMutual(prisma, low, high, false)).toBeNull();
    });

    it.each([
      ['the earlier swipe', true, false],
      ['this swipe', false, true],
      ['neither swipe', false, false],
    ])('MAT-10: superLike is set when %s was a super like', async (_label, reverseSuper, nowSuper) => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ is_super: reverseSuper }])
        .mockResolvedValueOnce([buildMatch()]);
      await creator.createIfMutual(prisma, low, high, nowSuper);
      const insert = prisma.$queryRaw.mock.calls[1]!;
      // Template values: low, high, isSuper, ... — the super-like flag is the third value.
      expect(insert.slice(1)[2]).toBe(reverseSuper || nowSuper);
    });

    it('MAT-60: the new match expires after the 48 h window', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ is_super: false }]).mockResolvedValueOnce([buildMatch()]);
      await creator.createIfMutual(prisma, low, high, false);
      expect(prisma.$queryRaw.mock.calls[1]!.slice(1)).toContain(MATCH_EXPIRY.windowMs);
    });
  });

  describe('announce', () => {
    it('MAT-5, MAT-40, MAT-42: emits matches.created once and pushes realtime only to the first swiper', async () => {
      const [low, high] = pair();
      const match = buildMatch({ userLowId: low, userHighId: high, isSuperLike: true, expiresAt: TEST_NOW });
      await creator.announce({ match, created: true, firstSwiperId: low, secondSwiperId: high });

      expect(events.named(MATCH_EVENTS.created)).toEqual([
        {
          event: MATCH_EVENTS.created,
          payload: {
            matchId: match.id,
            userLowId: low,
            userHighId: high,
            firstSwiperId: low,
            secondSwiperId: high,
            isSuperLike: true,
            createdAt: match.createdAt,
            expiresAt: TEST_NOW,
          },
        },
      ]);
      expect(pubsub.published).toHaveLength(1);
      expect(pubsub.published[0]).toMatchObject({
        topic: MATCH_TOPICS.created,
        payload: { recipientId: low, match: { id: match.id, other: { userId: high }, isSuperLike: true } },
      });
    });

    it('MAT-3, MAT-5: a match this call did not create announces nothing', async () => {
      await creator.announce({
        match: buildMatch(),
        created: false,
        firstSwiperId: 'a',
        secondSwiperId: 'b',
      });
      await creator.announce(null);
      expect(events.emitted).toHaveLength(0);
      expect(pubsub.published).toHaveLength(0);
    });

    it('P3.4: no realtime event when the first swiper cannot see the other member', async () => {
      const [low, high] = pair();
      hidden.add(high);
      await creator.announce({
        match: buildMatch({ userLowId: low, userHighId: high }),
        created: true,
        firstSwiperId: low,
        secondSwiperId: high,
      });
      expect(events.named(MATCH_EVENTS.created)).toHaveLength(1);
      expect(pubsub.published).toHaveLength(0);
    });
  });

  describe('activeMatch / matchOutput', () => {
    it('MAT-10: returns the payload for a member of an active match', async () => {
      const [low, high] = pair();
      const match = buildMatch({ userLowId: low, userHighId: high, seenByLowAt: TEST_NOW });
      prisma.match.findFirst.mockResolvedValue(match);
      expect(await reader.matchOutput(low, match.id)).toEqual({
        id: match.id,
        other: { userId: high },
        createdAt: match.createdAt,
        isSuperLike: false,
        isNew: false,
        expiresAt: null,
        canExtend: false,
      });
      expect(prisma.match.findFirst).toHaveBeenCalledWith({
        where: { id: match.id, unmatchedAt: null, OR: [{ userLowId: low }, { userHighId: low }] },
      });
    });

    it('P3.4: an ended, foreign or unknown match is NOT_FOUND', async () => {
      prisma.match.findFirst.mockResolvedValue(null);
      await expectCode(reader.activeMatch(uuid(), uuid()), MatchErrorCode.NOT_FOUND);
    });

    it('P3.4, MAT-23: a match whose other member is not visible is NOT_FOUND', async () => {
      const [low, high] = pair();
      hidden.add(high);
      prisma.match.findFirst.mockResolvedValue(buildMatch({ userLowId: low, userHighId: high }));
      await expectCode(reader.matchOutput(low, uuid()), MatchErrorCode.NOT_FOUND);
    });
  });

  describe('markSeen', () => {
    it.each([
      ['low', 'seenByLowAt'],
      ['high', 'seenByHighAt'],
    ] as const)(
      "MAT-12: sets only the %s member's seen time, and only while it is empty",
      async (side, field) => {
        useFixedClock();
        const [low, high] = pair();
        const match = buildMatch({ userLowId: low, userHighId: high });
        prisma.match.findFirst.mockResolvedValue(match);
        expect(await reader.markSeen(side === 'low' ? low : high, match.id)).toBe(true);
        expect(prisma.match.updateMany).toHaveBeenCalledWith({
          where: { id: match.id, [field]: null },
          data: { [field]: TEST_NOW },
        });
      },
    );

    it('MAT-12: marking twice is ok (the second update matches no row)', async () => {
      prisma.match.findFirst.mockResolvedValue(buildMatch());
      prisma.match.updateMany.mockResolvedValue({ count: 0 });
      expect(await reader.markSeen(uuid(), uuid())).toBe(true);
    });

    it('P3.4: an ended match cannot be marked seen', async () => {
      prisma.match.findFirst.mockResolvedValue(null);
      await expectCode(reader.markSeen(uuid(), uuid()), MatchErrorCode.NOT_FOUND);
    });
  });

  describe('unseen', () => {
    it("MAT-12: lists the viewer's unseen active matches newest first, capped at 50", async () => {
      const [low, high] = pair();
      prisma.match.findMany.mockResolvedValue([buildMatch({ userLowId: low, userHighId: high })]);
      const out = await reader.unseen(low, 500);
      expect(out).toHaveLength(1);
      expect(out[0]!.isNew).toBe(true);
      expect(prisma.match.findMany).toHaveBeenCalledWith({
        where: {
          unmatchedAt: null,
          OR: [
            { userLowId: low, seenByLowAt: null },
            { userHighId: low, seenByHighAt: null },
          ],
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      });
    });
  });

  describe('list', () => {
    const viewer = '00000000-0000-0000-0000-000000000000';
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        buildMatch({
          userLowId: viewer,
          userHighId: uuid(),
          createdAt: new Date(TEST_NOW.getTime() - i * 1000),
        }),
      );

    it('MAT-20, MAT-22, MAT-23: active matches newest first, 30 per page, with a next cursor', async () => {
      prisma.match.findMany.mockResolvedValue(rows(31));
      const out = await reader.list(viewer);
      expect(out.data).toHaveLength(30);
      expect(out.pageInfo).toMatchObject({ hasNextPage: true, hasPreviousPage: false });
      const args = prisma.match.findMany.mock.calls[0]![0]!;
      expect(args).toMatchObject({
        where: { unmatchedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 31,
      });
      const last = out.data[29]!;
      expect(tryDecodeCursor(out.pageInfo.endCursor)).toEqual({
        t: last.createdAt.toISOString(),
        id: last.id,
      });
    });

    it('MAT-22: the next page continues strictly after the cursor', async () => {
      prisma.match.findMany.mockResolvedValue(rows(31));
      const first = await reader.list(viewer);
      prisma.match.findMany.mockResolvedValue(rows(2));
      const second = await reader.list(viewer, 30, first.pageInfo.endCursor);
      expect(second.pageInfo).toMatchObject({ hasNextPage: false, hasPreviousPage: true });
      const where = prisma.match.findMany.mock.calls[1]![0]!.where as { AND: unknown[] };
      const last = first.data[29]!;
      expect(where.AND).toEqual([
        { OR: [{ createdAt: { lt: last.createdAt } }, { createdAt: last.createdAt, id: { lt: last.id } }] },
      ]);
    });

    it('MAT-22: a malformed cursor restarts the list', async () => {
      prisma.match.findMany.mockResolvedValue([]);
      await reader.list(viewer, 30, 'garbage');
      expect(prisma.match.findMany.mock.calls[0]![0]!.where).not.toHaveProperty('AND');
    });

    it('MAT-23: a suspended member (no public profile) drops out of the list', async () => {
      const [a, b] = rows(2);
      hidden.add(b!.userHighId);
      prisma.match.findMany.mockResolvedValue([a!, b!]);
      const out = await reader.list(viewer);
      expect(out.data.map((m) => m.id)).toEqual([a!.id]);
    });

    it("MAT-21: isNew is the viewer's own seen flag", async () => {
      const seen = buildMatch({ userLowId: viewer, seenByLowAt: TEST_NOW, seenByHighAt: null });
      const fresh = buildMatch({ userLowId: viewer, seenByLowAt: null, seenByHighAt: TEST_NOW });
      prisma.match.findMany.mockResolvedValue([seen, fresh]);
      const out = await reader.list(viewer);
      expect(out.data.map((m) => m.isNew)).toEqual([false, true]);
    });
  });

  describe('likesYou', () => {
    const viewer = uuid();

    it('MAT-26, MAT-27, P7.3: free members get the count and up to 10 blurred tiles with no identity', async () => {
      const likers = Array.from({ length: 12 }, () => liker());
      prisma.$queryRaw.mockResolvedValue(likers);
      photos.visiblePhotos.mockResolvedValue(
        new Map(likers.slice(0, 9).map((l) => [l.swiper_id, [{ id: uuid(), storageKey: 'k', bucket: 'b' }]])),
      );
      const out = await likes.likesYou(viewer);

      expect(entitlements.has).toHaveBeenCalledWith(viewer, PaidFeature.LIKES_YOU);
      expect(out.count).toBe(12);
      expect(out.unlocked).toBe(false);
      expect(out.profiles).toEqual([]);
      expect(out.previews).toHaveLength(LIKES_YOU_PREVIEW_COUNT);
      expect(out.previews.every((p) => Object.keys(p).join() === 'imageUrl')).toBe(true);
      // MAT-44: a liker without an approved photo is a tile with a null image.
      expect(out.previews[9]).toEqual({ imageUrl: null });
      expect(out.pageInfo.hasNextPage).toBe(false);
    });

    it('MAT-25: blocked likers are neither counted nor shown', async () => {
      const [a, b] = [liker(), liker()];
      blocked.add(b.swiper_id);
      prisma.$queryRaw.mockResolvedValue([a, b]);
      const out = await likes.likesYou(viewer);
      expect(out.count).toBe(1);
      expect(out.previews).toHaveLength(1);
    });

    it('MAT-28, MAT-44: Gold members get full profiles with isSuperLike and likedAt, 20 per page', async () => {
      unlocked = true;
      const likers = Array.from({ length: 21 }, (_, i) =>
        liker({ liked_at: new Date(TEST_NOW.getTime() - i * 1000), is_super: i === 0 }),
      );
      prisma.$queryRaw.mockResolvedValue(likers);
      const out = await likes.likesYou(viewer);
      expect(out.unlocked).toBe(true);
      expect(out.count).toBe(21);
      expect(out.previews).toEqual([]);
      expect(out.profiles).toHaveLength(20);
      expect(out.profiles[0]).toEqual({
        profile: { userId: likers[0]!.swiper_id },
        isSuperLike: true,
        likedAt: likers[0]!.liked_at,
      });
      expect(out.pageInfo.hasNextPage).toBe(true);
      expect(blur.previewUrl).not.toHaveBeenCalled();
    });

    it('MAT-28: the next page starts after the cursor across rank groups (super, priority, rest)', async () => {
      unlocked = true;
      const t = (s: number) => new Date(TEST_NOW.getTime() - s * 1000);
      const likers = [
        liker({ is_super: true, liked_at: t(5) }),
        liker({ is_priority: true, liked_at: t(1) }),
        liker({ liked_at: t(0) }),
        liker({ liked_at: t(3) }),
      ];
      prisma.$queryRaw.mockResolvedValue(likers);
      const page1 = await likes.likesYou(viewer, 2);
      expect(page1.profiles.map((p) => p.profile.userId)).toEqual([
        likers[0]!.swiper_id,
        likers[1]!.swiper_id,
      ]);
      const page2 = await likes.likesYou(viewer, 2, page1.pageInfo.endCursor);
      expect(page2.profiles.map((p) => p.profile.userId)).toEqual([
        likers[2]!.swiper_id,
        likers[3]!.swiper_id,
      ]);
      expect(page2.pageInfo).toMatchObject({ hasNextPage: false, hasPreviousPage: true });
    });
  });

  describe('unmatch / end', () => {
    it('MAT-30, MAT-31, MAT-42: ends the match once and tells both apps only the match id', async () => {
      useFixedClock();
      const [low, high] = pair();
      const match = buildMatch({ userLowId: low, userHighId: high });
      prisma.match.findFirst.mockResolvedValue(match);
      prisma.match.updateMany.mockResolvedValue({ count: 1 });

      expect(await service.unmatch(high, match.id)).toBe(true);
      expect(prisma.match.updateMany).toHaveBeenCalledWith({
        where: { id: match.id, unmatchedAt: null },
        data: { unmatchedAt: TEST_NOW, unmatchedById: high, endedReason: MatchEndedReason.UNMATCH },
      });
      expect(events.named(MATCH_EVENTS.unmatched).map((e) => e.payload)).toEqual([
        {
          matchId: match.id,
          userLowId: low,
          userHighId: high,
          endedBy: high,
          reason: MatchEndedReason.UNMATCH,
        },
      ]);
      expect(pubsub.published).toEqual([
        { topic: MATCH_TOPICS.removed, payload: { recipientId: low, matchId: match.id } },
        { topic: MATCH_TOPICS.removed, payload: { recipientId: high, matchId: match.id } },
      ]);
    });

    it('MAT-32, P3.4: unmatching an ended or foreign match is NOT_FOUND', async () => {
      prisma.match.findFirst.mockResolvedValue(null);
      await expectCode(service.unmatch(uuid(), uuid()), MatchErrorCode.NOT_FOUND);
      expect(prisma.match.updateMany).not.toHaveBeenCalled();
    });

    it('MAT-30: two racing ends emit one event: the loser changes nothing and announces nothing', async () => {
      prisma.match.updateMany.mockResolvedValue({ count: 0 });
      expect(await service.end(buildMatch(), MatchEndedReason.UNMATCH, uuid())).toBe(false);
      expect(events.emitted).toHaveLength(0);
      expect(pubsub.published).toHaveLength(0);
    });

    it('MAT-62: an extra guard narrows the conditional update', async () => {
      prisma.match.updateMany.mockResolvedValue({ count: 1 });
      const match = buildMatch();
      await service.end(match, MatchEndedReason.EXPIRED, null, { expiresAt: { lte: TEST_NOW } });
      expect(prisma.match.updateMany.mock.calls[0]![0]!.where).toEqual({
        expiresAt: { lte: TEST_NOW },
        id: match.id,
        unmatchedAt: null,
      });
    });
  });

  describe('endAllFor / endBetween / user events', () => {
    it('MAT-33: block, deletion and ban end every active match of the member', async () => {
      const user = uuid();
      prisma.match.findMany.mockResolvedValue([buildMatch(), buildMatch(), buildMatch()]);
      prisma.match.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 1 });
      expect(await service.endAllFor(user, MatchEndedReason.BANNED)).toBe(2);
      expect(prisma.match.findMany).toHaveBeenCalledWith({
        where: { unmatchedAt: null, OR: [{ userLowId: user }, { userHighId: user }] },
      });
      expect(
        events
          .named(MATCH_EVENTS.unmatched)
          .every((e) => (e.payload as { endedBy: unknown }).endedBy === null),
      ).toBe(true);
    });

    it("SAF-4, MAT-33: endBetween ends the pair's active match with the given reason", async () => {
      const [low, high] = pair();
      const match = buildMatch({ userLowId: low, userHighId: high });
      prisma.match.findFirst.mockResolvedValue(match);
      prisma.match.updateMany.mockResolvedValue({ count: 1 });
      expect(await service.endBetween(high, low, MatchEndedReason.BLOCK, high)).toBe(true);
      expect(prisma.match.findFirst).toHaveBeenCalledWith({
        where: { userLowId: low, userHighId: high, unmatchedAt: null },
      });
      expect(events.named(MATCH_EVENTS.unmatched)[0]!.payload).toMatchObject({
        reason: MatchEndedReason.BLOCK,
        endedBy: high,
      });
    });

    it('SAF-4: endBetween without an active match does nothing', async () => {
      prisma.match.findFirst.mockResolvedValue(null);
      expect(await service.endBetween('a', 'b', MatchEndedReason.BLOCK, 'a')).toBe(false);
      expect(prisma.match.updateMany).not.toHaveBeenCalled();
    });

    it.each(['onUserDeleted', 'onUserPurged'] as const)(
      "MAT-43: %s ends the member's matches with reason deleted",
      async (handler) => {
        const match: Match = buildMatch();
        prisma.match.findMany.mockResolvedValue([match]);
        prisma.match.updateMany.mockResolvedValue({ count: 1 });
        await service[handler]({ userId: match.userLowId } as never);
        expect(prisma.match.updateMany.mock.calls[0]![0]!.data).toMatchObject({
          endedReason: MatchEndedReason.DELETED,
          unmatchedById: null,
        });
      },
    );

    it('MAT-43: a failure in the event handler is logged, not thrown', async () => {
      prisma.match.findMany.mockRejectedValue(new Error('db down'));
      await expect(service.onUserDeleted({ userId: uuid() } as never)).resolves.toBeUndefined();
    });
  });
});
