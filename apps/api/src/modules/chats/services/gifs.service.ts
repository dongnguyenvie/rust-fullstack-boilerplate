import { Inject, Injectable, Logger } from '@nestjs/common';
import { RedisService } from '@core/redis/redis.service';
import { CHAT_LIMITS } from '../chats.constants';
import type { GifPage } from '../dtos/chat.dto';
import { GIF_PROVIDER, type GifProvider, type ProviderGif, type ProviderGifPage } from '../gifs/gif.provider';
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

  async trending(first?: number | null, offset?: number | null): Promise<GifPage> {
    const [limit, from] = paging(first, offset);
    return this.cached(`chats:gifs:trending:${limit}:${from}`, () => this.provider.trending(limit, from));
  }

  async search(
    userId: string,
    query: string,
    first?: number | null,
    offset?: number | null,
    locale?: string | null,
  ): Promise<GifPage> {
    const q = query.trim().slice(0, CHAT_LIMITS.gifQueryMax);
    if (!q) return this.trending(first, offset);
    await this.limits.consumeGifSearch(userId);
    const [limit, from] = paging(first, offset);
    const lang = locale === 'vi' ? 'vi' : 'en';
    return this.cached(`chats:gifs:search:${lang}:${limit}:${from}:${q.toLowerCase()}`, () =>
      this.provider.search(q, limit, from, lang),
    );
  }

  /** CHA-73: looked up again at the provider; never trusts URLs from the client. */
  byId(id: string): Promise<ProviderGif | null> {
    return this.provider.byId(id);
  }

  private async cached(key: string, load: () => Promise<ProviderGifPage>): Promise<GifPage> {
    try {
      const hit = await this.redis.get(key);
      if (hit) return toPage(JSON.parse(hit) as ProviderGifPage);
    } catch {
      // Cache down: go to the provider.
    }
    let page: ProviderGifPage;
    try {
      page = await load();
    } catch (error) {
      this.logger.warn(`GIF provider failed: ${(error as Error).message}`);
      return { data: [], nextOffset: null };
    }
    void this.redis.set(key, JSON.stringify(page), CHAT_LIMITS.gifCacheTtlS).catch(() => undefined);
    return toPage(page);
  }
}

function paging(first?: number | null, offset?: number | null): [number, number] {
  const limit = Math.min(Math.max(first ?? CHAT_LIMITS.gifsPageSize, 1), CHAT_LIMITS.gifsPageSizeMax);
  return [limit, Math.min(Math.max(offset ?? 0, 0), 4999)];
}

function toPage(page: ProviderGifPage): GifPage {
  return {
    data: page.gifs.map(({ id, url, stillUrl, width, height, title }) => ({ id, url, stillUrl, width, height, title })),
    nextOffset: page.nextOffset,
  };
}
