import type { MemberPrincipal } from '@core/auth/principals';
import { DiscoveryResolver } from './discovery.resolver';
import type { DiscoveryService } from './discovery.service';
import type { BoostService } from './services/boost.service';
import type { TopPicksService } from './services/top-picks.service';

describe('DiscoveryResolver', () => {
  const user = { id: 'u1' } as MemberPrincipal;
  const discovery = {
    deck: jest.fn(async () => 'deck'),
    exploreDeck: jest.fn(async () => 'explore'),
    myCardPreview: jest.fn(async () => 'card'),
  };
  const boosts = {
    status: jest.fn(async () => 'status'),
    activate: jest.fn(async () => 'started'),
    dismissSummary: jest.fn(async () => 'dismissed'),
  };
  const topPicks = { topPicks: jest.fn(async () => 'picks') };
  const resolver = new DiscoveryResolver(
    discovery as unknown as DiscoveryService,
    boosts as unknown as BoostService,
    topPicks as unknown as TopPicksService,
  );

  it('DIS-12: discoveryDeck passes first and after for the signed-in member', async () => {
    expect(await resolver.discoveryDeck(user, { first: 5, after: 'c' })).toBe('deck');
    expect(discovery.deck).toHaveBeenCalledWith('u1', 5, 'c');
  });

  it('DIS-131: exploreDeck passes the theme', async () => {
    expect(await resolver.exploreDeck(user, { theme: 'travel', first: 10 })).toBe('explore');
    expect(discovery.exploreDeck).toHaveBeenCalledWith('u1', 'travel', 10, undefined);
  });

  it('DIS-125: topPicks', async () => {
    expect(await resolver.topPicks(user)).toBe('picks');
    expect(topPicks.topPicks).toHaveBeenCalledWith('u1');
  });

  it('PRO-40: myCardPreview wraps the card', async () => {
    expect(await resolver.myCardPreview(user)).toEqual({ card: 'card' });
  });

  it('DIS-101, DIS-105: Boost operations wrap the status in { boost }', async () => {
    expect(await resolver.myBoost(user)).toEqual({ boost: 'status' });
    expect(await resolver.activateBoost(user)).toEqual({ boost: 'started' });
    expect(await resolver.dismissBoostSummary(user, { id: 'b1' })).toEqual({ boost: 'dismissed' });
    expect(boosts.dismissSummary).toHaveBeenCalledWith('u1', 'b1');
  });
});
