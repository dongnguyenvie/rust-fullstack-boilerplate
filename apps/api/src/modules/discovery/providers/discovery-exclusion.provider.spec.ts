import { DiscoveryExclusions } from './discovery-exclusion.provider';

describe('DiscoveryExclusions', () => {
  it('DIS-3: excludes nobody while no provider is registered', async () => {
    const exclusions = new DiscoveryExclusions();
    expect(await exclusions.excludedUserIds('v')).toEqual([]);
    expect(await exclusions.likedViewerIds('v')).toEqual([]);
    expect(await exclusions.superLikedViewerIds('v')).toEqual([]);
  });

  it('DIS-3: unions every provider, without duplicates', async () => {
    const exclusions = new DiscoveryExclusions();
    exclusions.register({ excludedUserIds: async () => ['a', 'b'] });
    exclusions.register({ excludedUserIds: async () => ['b', 'c'] });
    expect((await exclusions.excludedUserIds('v')).sort()).toEqual(['a', 'b', 'c']);
  });

  it('DIS-10, DIS-42: liked and super-liked lists come from providers that implement them, order kept', async () => {
    const exclusions = new DiscoveryExclusions();
    exclusions.register({ excludedUserIds: async () => [] });
    exclusions.register({
      excludedUserIds: async () => [],
      likedViewerIds: async () => ['l1', 'l2'],
      superLikedViewerIds: async () => ['s2', 's1'],
    });
    expect(await exclusions.likedViewerIds('v')).toEqual(['l1', 'l2']);
    expect(await exclusions.superLikedViewerIds('v')).toEqual(['s2', 's1']);
  });

  it('passes the viewer id to each provider', async () => {
    const exclusions = new DiscoveryExclusions();
    const excludedUserIds = jest.fn(async () => []);
    exclusions.register({ excludedUserIds });
    await exclusions.excludedUserIds('viewer-1');
    expect(excludedUserIds).toHaveBeenCalledWith('viewer-1');
  });
});
