import { SwipeAction } from '@repo/core';
import type { Swipe } from '@core/prisma/generated';
import {
  buildMatch,
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  uuid,
  type PrismaMock,
} from '@test/index';
import { MatchCreationService } from './match-creation.service';
import { MatchesSwipeMatcher, type MatchRef } from './matches-swipe.matcher';

const swipe = (o: Partial<Swipe> = {}): Swipe =>
  ({
    id: uuid(),
    swiperId: uuid(),
    targetId: uuid(),
    action: SwipeAction.LIKE,
    createdAt: TEST_NOW,
    ...o,
  }) as Swipe;

describe('MatchesSwipeMatcher', () => {
  let matcher: MatchesSwipeMatcher;
  let prisma: PrismaMock;
  const matches = { createIfMutual: jest.fn(), announce: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [MatchesSwipeMatcher],
      [{ token: MatchCreationService, useValue: matches }],
    );
    matcher = module.get(MatchesSwipeMatcher);
  });

  it('MAT-1: a like without a reverse like makes no match', async () => {
    matches.createIfMutual.mockResolvedValue(null);
    expect(await matcher.onPositiveSwipe(prisma, swipe())).toBeNull();
  });

  it('MAT-10, MAT-40, MAT-66: a new match carries the swipe-response fields and the creation for afterCommit', async () => {
    const s = swipe({ action: SwipeAction.SUPER_LIKE });
    const [low, high] = [s.swiperId, s.targetId].sort() as [string, string];
    const match = buildMatch({
      userLowId: low,
      userHighId: high,
      isSuperLike: true,
      expiresAt: new Date(TEST_NOW.getTime() + 3_600_000),
    });
    const creation = { match, created: true, firstSwiperId: s.targetId, secondSwiperId: s.swiperId };
    matches.createIfMutual.mockResolvedValue(creation);

    const ref = (await matcher.onPositiveSwipe(prisma, s)) as MatchRef;
    expect(matches.createIfMutual).toHaveBeenCalledWith(prisma, s.swiperId, s.targetId, true);
    expect(ref).toEqual({
      matchId: match.id,
      createdAt: match.createdAt,
      isSuperLike: true,
      otherUserId: s.targetId,
      expiresAt: match.expiresAt,
      canExtend: expect.any(Boolean),
      creation,
    });
  });

  it('MAT-3: when another request created the match, this one returns it without a creation (no second announce)', async () => {
    const s = swipe();
    matches.createIfMutual.mockResolvedValue({
      match: buildMatch(),
      created: false,
      firstSwiperId: s.targetId,
      secondSwiperId: s.swiperId,
    });
    const ref = (await matcher.onPositiveSwipe(prisma, s)) as MatchRef;
    expect(ref.creation).toBeUndefined();
    await matcher.afterCommit(ref);
    expect(matches.announce).toHaveBeenCalledWith(null);
  });

  it('MAT-5: afterCommit announces the creation', async () => {
    const creation = { match: buildMatch(), created: true, firstSwiperId: 'a', secondSwiperId: 'b' };
    await matcher.afterCommit({ matchId: 'm', createdAt: TEST_NOW, creation } as MatchRef);
    expect(matches.announce).toHaveBeenCalledWith(creation);
  });

  it('DIS-53: matchBetween finds any match of the pair, ordered, and names the other member', async () => {
    const [a, b] = [uuid(), uuid()];
    const [low, high] = [a, b].sort() as [string, string];
    const match = buildMatch({ userLowId: low, userHighId: high, unmatchedAt: TEST_NOW });
    prisma.match.findUnique.mockResolvedValue(match);
    const ref = (await matcher.matchBetween(prisma, b, a)) as MatchRef;
    expect(prisma.match.findUnique).toHaveBeenCalledWith({
      where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
    });
    expect(ref).toMatchObject({ matchId: match.id, otherUserId: a, canExtend: false });
  });

  it('DIS-53: matchBetween is null when the pair never matched', async () => {
    prisma.match.findUnique.mockResolvedValue(null);
    expect(await matcher.matchBetween(prisma, 'a', 'b')).toBeNull();
  });
});
