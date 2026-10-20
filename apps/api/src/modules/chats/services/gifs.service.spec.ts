import { ChatErrorCode } from '@repo/core';
import { createRedisServiceFake, createTestingModule } from '@test/index';
import { RedisService } from '@core/redis/redis.service';
import { encodeCursor } from '@shared/pagination/cursor';
import { ChatError } from '../chats.errors';
import { GIF_PROVIDER, type ProviderGif } from '../providers/gif.provider';
import { ChatLimitsService } from './chat-limits.service';
import { GifsService } from './gifs.service';

const gif = (id: string): ProviderGif => ({
  provider: 'stub',
  id,
  url: `https://g/${id}.gif`,
  stillUrl: `https://g/${id}.png`,
  width: 200,
  height: 100,
  title: id,
});

describe('GifsService (CHA-72, CHA-73)', () => {
  let service: GifsService;
  let redis: RedisService;
  const provider = { trending: jest.fn(), search: jest.fn(), byId: jest.fn() };
  const limits = { consumeGifSearch: jest.fn() };

  beforeEach(async () => {
    redis = createRedisServiceFake();
    await redis.getClient().flushall();
    provider.trending.mockResolvedValue({ gifs: [gif('a'), gif('b')], nextOffset: 2 });
    provider.search.mockResolvedValue({ gifs: [gif('c')], nextOffset: null });
    limits.consumeGifSearch.mockResolvedValue(undefined);
    const module = await createTestingModule(
      [GifsService],
      [
        { token: GIF_PROVIDER, useValue: provider },
        { token: RedisService, useValue: redis },
        { token: ChatLimitsService, useValue: limits },
      ],
    );
    service = module.get(GifsService);
  });

  it('CHA-72: trending is 24 per page with an opaque offset cursor', async () => {
    const page = await service.trending({});
    expect(provider.trending).toHaveBeenCalledWith(24, 0);
    expect(page.data.map((g) => g.id)).toEqual(['a', 'b']);
    expect(page.data[0]).not.toHaveProperty('provider');
    expect(page.pageInfo).toEqual({
      hasNextPage: true,
      hasPreviousPage: false,
      startCursor: encodeCursor({ offset: 0 }),
      endCursor: encodeCursor({ offset: 2 }),
    });
    await service.trending({ first: 500, after: page.pageInfo.endCursor });
    expect(provider.trending).toHaveBeenLastCalledWith(50, 2);
  });

  it('CHA-72: a malformed cursor restarts at the first page', async () => {
    await service.trending({ after: 'garbage' });
    expect(provider.trending).toHaveBeenCalledWith(24, 0);
  });

  it('CHA-72: results are cached per (query, page)', async () => {
    await service.trending({});
    await service.trending({});
    expect(provider.trending).toHaveBeenCalledTimes(1);
    expect(await redis.getClient().ttl('chats:gifs:trending:24:0')).toBe(600);
  });

  it('CHA-72: search trims the query, passes the locale and costs one rate-limit slot', async () => {
    const page = await service.search('user-1', { query: '  Cats ', locale: 'vi' });
    expect(limits.consumeGifSearch).toHaveBeenCalledWith('user-1');
    expect(provider.search).toHaveBeenCalledWith('Cats', 24, 0, 'vi');
    expect(page.pageInfo.hasNextPage).toBe(false);
    await service.search('user-1', { query: 'cats', locale: 'fr' });
    expect(provider.search).toHaveBeenLastCalledWith('cats', 24, 0, 'en');
  });

  it('CHA-72: an empty query is the trending list and costs nothing', async () => {
    await service.search('user-1', { query: '   ' });
    expect(provider.trending).toHaveBeenCalled();
    expect(limits.consumeGifSearch).not.toHaveBeenCalled();
  });

  it('CHA-72: over the search limit is RATE_LIMITED', async () => {
    limits.consumeGifSearch.mockRejectedValue(
      new ChatError(ChatErrorCode.RATE_LIMITED, { retryAfterSeconds: 30 }),
    );
    await expect(service.search('user-1', { query: 'cats' })).rejects.toMatchObject({
      code: ChatErrorCode.RATE_LIMITED,
    });
    expect(provider.search).not.toHaveBeenCalled();
  });

  it('a failing provider gives an empty page', async () => {
    provider.trending.mockRejectedValue(new Error('down'));
    await expect(service.trending({})).resolves.toMatchObject({
      data: [],
      pageInfo: { hasNextPage: false, endCursor: null },
    });
  });

  it('CHA-73: byId goes to the provider', async () => {
    provider.byId.mockResolvedValue(gif('z'));
    await expect(service.byId('z')).resolves.toMatchObject({ id: 'z' });
  });
});
