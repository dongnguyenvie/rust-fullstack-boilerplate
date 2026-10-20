import { Inject, Injectable, Logger } from '@nestjs/common';
import { RedisService } from '@core/redis/redis.service';
import { CHAT_LIMITS } from '../chats.constants';
import { encodeCursor, tryDecodeCursor } from '@shared/pagination/cursor';
import type { SearchGifsInput } from '../dtos/search-gifs.input';
import type { TrendingGifsInput } from '../dtos/trending-gifs.input';
import type { SearchGifsOutput } from '../dtos/search-gifs.output';
import type { TrendingGifsOutput } from '../dtos/trending-gifs.output';
import {
  GIF_PROVIDER,
  type GifProvider,
  type ProviderGif,
  type ProviderGifPage,
} from '../providers/gif.provider';
import { ChatLimitsService } from './chat-limits.service';

/** CHA-72: trending and search through the provider, cached 10 minutes per (query, page). */
@Injectable()
export class GifsService {
  private readonly logger = new Logger(GifsService.name);

  constructor(
    @Inject(GIF_PROVIDER) private readonly provider: GifProvider,
    private readonly redis: RedisService,
    private readonly limits: ChatLimitsService,
  ) {}

  async trending({ first, after }: TrendingGifsInput): Promise<TrendingGifsOutput> {
    const [limit, from] = paging(first, after);
    return this.cached(from, `chats:gifs:trending:${limit}:${from}`, () =>
      this.provider.trending(limit, from),
    );
  }

  async search(userId: string, { query, first, after, locale }: SearchGifsInput): Promise<SearchGifsOutput> {
    const q = query.trim().slice(0, CHAT_LIMITS.gifQueryMax);
    if (!q) return this.trending({ first, after });
    await this.limits.consumeGifSearch(userId);
    const [limit, from] = paging(first, after);
    const lang = locale === 'vi' ? 'vi' : 'en';
    return this.cached(from, `chats:gifs:search:${lang}:${limit}:${from}:${q.toLowerCase()}`, () =>
      this.provider.search(q, limit, from, lang),
    );
  }

  /** CHA-73: looked up again at the provider; never trusts URLs from the client. */
  byId(id: string): Promise<ProviderGif | null> {
    return this.provider.byId(id);
  }

  private async cached(
    from: number,
    key: string,
    load: () => Promise<ProviderGifPage>,
  ): Promise<TrendingGifsOutput> {
    try {
      const hit = await this.redis.get(key);
      if (hit) return toPage(from, JSON.parse(hit) as ProviderGifPage);
    } catch {
      // Cache down: go to the provider.
    }
    let page: ProviderGifPage;
    try {
      page = await load();
    } catch (error) {
      this.logger.warn(`GIF provider failed: ${(error as Error).message}`);
      return toPage(from, { gifs: [], nextOffset: null });
    }
    void this.redis.set(key, JSON.stringify(page), CHAT_LIMITS.gifCacheTtlS).catch(() => undefined);
    return toPage(from, page);
  }
}

/** The offset travels as an opaque `after` cursor; a missing or malformed one restarts at the first page. */
function paging(first?: number | null, after?: string | null): [number, number] {
  const limit = Math.min(Math.max(first ?? CHAT_LIMITS.gifsPageSize, 1), CHAT_LIMITS.gifsPageSizeMax);
  const offset = tryDecodeCursor<{ offset: number }>(after)?.offset;
  return [limit, Math.min(Math.max(typeof offset === 'number' ? Math.trunc(offset) : 0, 0), 4999)];
}

function toPage(from: number, page: ProviderGifPage): TrendingGifsOutput {
  const data = page.gifs.map(({ id, url, stillUrl, width, height, title }) => ({
    id,
    url,
    stillUrl,
    width,
    height,
    title,
  }));
  return {
    data,
    pageInfo: {
      hasNextPage: page.nextOffset !== null,
      hasPreviousPage: from > 0,
      startCursor: data.length ? encodeCursor({ offset: from }) : null,
      endCursor: data.length ? encodeCursor({ offset: from + data.length }) : null,
    },
  };
}
