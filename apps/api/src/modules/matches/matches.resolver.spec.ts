import { PubSubService } from '@core/graphql/pubsub.service';
import type { MemberPrincipal } from '@core/auth/principals';
import { ProfilesService } from '@modules/profiles';
import type { SwipeMatch } from '@modules/swipes';
import { createPubSubFake, createTestingModule, TEST_NOW } from '@test/index';
import { MATCH_TOPICS } from './matches.events';
import { MatchesResolver } from './matches.resolver';
import { SwipeMatchResolver } from './matches-swipe-match.resolver';
import { MatchesService } from './matches.service';
import { LikesYouService } from './services/likes-you.service';
import { MatchExpiryService } from './services/match-expiry.service';
import { MatchReaderService } from './services/match-reader.service';

const user = { id: 'viewer' } as MemberPrincipal;

describe('MatchesResolver', () => {
  let resolver: MatchesResolver;
  let pubsub: ReturnType<typeof createPubSubFake>;
  const matches = {
    list: jest.fn(async () => ({ data: [], pageInfo: {} })),
    unseen: jest.fn(async () => [{ id: 'm1' }]),
    matchOutput: jest.fn(async () => ({ id: 'm1' })),
    likesYou: jest.fn(async () => ({ count: 0 })),
    markSeen: jest.fn(async () => true),
    unmatch: jest.fn(async () => true),
  };
  const expiry = { extend: jest.fn(async () => ({ id: 'm1' })) };

  beforeEach(async () => {
    pubsub = createPubSubFake();
    const module = await createTestingModule(
      [MatchesResolver],
      [
        { token: MatchesService, useValue: matches },
        { token: MatchReaderService, useValue: matches },
        { token: LikesYouService, useValue: matches },
        { token: MatchExpiryService, useValue: expiry },
        { token: PubSubService, useValue: pubsub },
      ],
    );
    resolver = module.get(MatchesResolver);
  });

  it('MAT-20..22: matches passes the page input', async () => {
    await resolver.listMatches(user, { first: 5, after: 'c' });
    expect(matches.list).toHaveBeenCalledWith('viewer', 5, 'c');
  });

  it('MAT-12: unseenMatches wraps the list as { matches }', async () => {
    expect(await resolver.unseenMatches(user)).toEqual({ matches: [{ id: 'm1' }] });
  });

  it('MAT-10: match wraps the payload as { match }', async () => {
    expect(await resolver.match(user, { id: 'm1' })).toEqual({ match: { id: 'm1' } });
    expect(matches.matchOutput).toHaveBeenCalledWith('viewer', 'm1');
  });

  it('MAT-44: likesYou passes the page input', async () => {
    await resolver.likesYou(user, { first: 20, after: 'c1' });
    expect(matches.likesYou).toHaveBeenCalledWith('viewer', 20, 'c1');
  });

  it('MAT-12, MAT-30: markMatchSeen and unmatch return { ok }', async () => {
    expect(await resolver.markMatchSeen(user, { matchId: 'm1' })).toEqual({ ok: true });
    expect(await resolver.unmatch(user, { matchId: 'm1' })).toEqual({ ok: true });
    expect(matches.unmatch).toHaveBeenCalledWith('viewer', 'm1');
  });

  it('MAT-64: extendMatch returns { match }', async () => {
    expect(await resolver.extendMatch(user, { matchId: 'm1' })).toEqual({ match: { id: 'm1' } });
    expect(expiry.extend).toHaveBeenCalledWith('viewer', 'm1');
  });

  it('MAT-40, MAT-41: subscriptions listen on the match topics', () => {
    resolver.matchCreated();
    resolver.matchRemoved();
    expect(pubsub.asyncIterator.mock.calls).toEqual([[MATCH_TOPICS.created], [MATCH_TOPICS.removed]]);
  });
});

describe('SwipeMatchResolver', () => {
  let resolver: SwipeMatchResolver;
  const profiles = { publicProfile: jest.fn(async (_v: string, id: string) => ({ userId: id })) };
  const ref = {
    matchId: 'm1',
    createdAt: TEST_NOW,
    isSuperLike: true,
    otherUserId: 'other',
    expiresAt: TEST_NOW,
    canExtend: true,
  } as unknown as SwipeMatch;

  beforeEach(async () => {
    const module = await createTestingModule(
      [SwipeMatchResolver],
      [{ token: ProfilesService, useValue: profiles }],
    );
    resolver = module.get(SwipeMatchResolver);
  });

  it('MAT-40, MAT-66: completes the swipe response match fields', async () => {
    expect(resolver.id(ref)).toBe('m1');
    expect(resolver.isSuperLike(ref)).toBe(true);
    expect(resolver.expiresAt(ref)).toBe(TEST_NOW);
    expect(resolver.canExtend(ref)).toBe(true);
    expect(await resolver.other(user, ref)).toEqual({ userId: 'other' });
    expect(profiles.publicProfile).toHaveBeenCalledWith('viewer', 'other');
  });

  it('MAT-66: a bare ref defaults to no super like, no expiry, no extend', () => {
    const bare = { matchId: 'm2', createdAt: TEST_NOW } as SwipeMatch;
    expect([resolver.isSuperLike(bare), resolver.expiresAt(bare), resolver.canExtend(bare)]).toEqual([
      false,
      null,
      false,
    ]);
  });
});
