import { SwipeAction } from '@repo/core';
import type { MemberPrincipal } from '@core/auth/principals';
import { SwipesResolver } from './swipes.resolver';
import type { SwipesService } from './swipes.service';

describe('SwipesResolver', () => {
  const user = { id: 'u1' } as MemberPrincipal;
  const swipes = {
    swipe: jest.fn(async () => ({ swipe: {}, match: null, limits: {} })),
    rewind: jest.fn(async () => ({ swipe: {}, limits: {} })),
    sentLikes: jest.fn(async () => ({ data: [], pageInfo: {} })),
    swipeLimits: jest.fn(async () => ({ likesRemaining: 50 })),
  };
  let resolver: SwipesResolver;

  // Constructed directly: a Nest test module would also have to build MemberGuard's ConsentGuard.
  beforeEach(() => {
    resolver = new SwipesResolver(swipes as unknown as SwipesService);
  });

  it('DIS-25: swipe passes the member, target and action', async () => {
    await resolver.swipe(user, { targetId: 't1', action: SwipeAction.SUPER_LIKE });
    expect(swipes.swipe).toHaveBeenCalledWith('u1', 't1', SwipeAction.SUPER_LIKE);
  });

  it('DIS-50: rewind is for the signed-in member', async () => {
    await resolver.rewind(user);
    expect(swipes.rewind).toHaveBeenCalledWith('u1');
  });

  it('SUB-40: sentLikes passes the page arguments', async () => {
    await resolver.sentLikes(user, { first: 5, after: 'c' });
    expect(swipes.sentLikes).toHaveBeenCalledWith('u1', 5, 'c');
  });

  it('DIS-36: swipeLimits wraps the limits as { limits }', async () => {
    expect(await resolver.swipeLimits(user)).toEqual({ limits: { likesRemaining: 50 } });
  });
});
