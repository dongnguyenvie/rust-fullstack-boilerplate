import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** DI token for the CHA-70 provider: GIPHY when `GIPHY_API_KEY` is set, else the dev stub. */
export const GIF_PROVIDER = 'GIF_PROVIDER';

/** CHA-71: the only rating let through. */
export const GIF_RATING = 'pg-13';

export interface ProviderGif {
  provider: string;
  id: string;
  /** Animated GIF. */
  url: string;
  stillUrl: string;
  width: number;
  height: number;
  title: string;
}

export interface ProviderGifPage {
  gifs: ProviderGif[];
  /** Offset of the next page, null at the end. */
  nextOffset: number | null;
}

export interface GifProvider {
  trending(limit: number, offset: number): Promise<ProviderGifPage>;
  search(query: string, limit: number, offset: number, locale: string): Promise<ProviderGifPage>;
  /** CHA-73: the GIF by id, null when unknown or not `pg-13` or milder. */
  byId(id: string): Promise<ProviderGif | null>;
}

/** CHA-71: GIPHY ratings from mildest; anything past `pg-13` (or unrated) is refused. */
const ALLOWED_RATINGS = ['g', 'pg', 'pg-13'];

interface GiphyImage {
  url?: string;
  width?: string;
  height?: string;
}

interface GiphyGif {
  id: string;
  title?: string;
  rating?: string;
  images?: { fixed_width?: GiphyImage; fixed_width_still?: GiphyImage };
}

interface GiphyResponse<T> {
  data: T;
  pagination?: { total_count: number; count: number; offset: number };
}

/** GIPHY v1 API (CHA-70); the key never leaves the server. */
@Injectable()
export class GiphyGifProvider implements GifProvider {
  private readonly logger = new Logger(GiphyGifProvider.name);
  private readonly base = 'https://api.giphy.com/v1/gifs';
  private readonly timeoutMs = 3000;

  constructor(private readonly config: ConfigService) {}

  async trending(limit: number, offset: number): Promise<ProviderGifPage> {
    const body = await this.get<GiphyGif[]>('/trending', { limit, offset });
    return this.page(body, limit, offset);
  }

  async search(query: string, limit: number, offset: number, locale: string): Promise<ProviderGifPage> {
    const body = await this.get<GiphyGif[]>('/search', { q: query, limit, offset, lang: locale });
    return this.page(body, limit, offset);
  }

  async byId(id: string): Promise<ProviderGif | null> {
    if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return null;
    try {
      const body = await this.get<GiphyGif>(`/${id}`, {});
      return toGif(body.data);
    } catch (error) {
      this.logger.warn(`GIPHY lookup of ${id} failed: ${(error as Error).message}`);
      return null;
    }
  }

  private page(body: GiphyResponse<GiphyGif[]>, limit: number, offset: number): ProviderGifPage {
    const gifs = body.data.map(toGif).filter((g): g is ProviderGif => !!g);
    const total = body.pagination?.total_count ?? 0;
    const next = offset + (body.pagination?.count ?? body.data.length);
    return { gifs, nextOffset: body.data.length >= limit && next < total ? next : null };
  }

  private async get<T>(path: string, params: Record<string, string | number>): Promise<GiphyResponse<T>> {
    const url = new URL(`${this.base}${path}`);
    url.searchParams.set('api_key', this.config.get<string>('chats.giphyApiKey') ?? '');
    url.searchParams.set('rating', GIF_RATING);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    const response = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as GiphyResponse<T>;
  }
}

function toGif(gif: GiphyGif | undefined): ProviderGif | null {
  const animated = gif?.images?.fixed_width;
  const still = gif?.images?.fixed_width_still;
  if (!gif || !ALLOWED_RATINGS.includes(gif.rating ?? '') || !animated?.url || !still?.url) return null;
  return {
    provider: 'giphy',
    id: gif.id,
    url: animated.url,
    stillUrl: still.url,
    width: Number(animated.width) || 200,
    height: Number(animated.height) || 200,
    title: gif.title ?? '',
  };
}

const STUB_GIFS: ProviderGif[] = Array.from({ length: 30 }, (_, i) => {
  const height = [150, 200, 180, 240][i % 4]!;
  return {
    provider: 'stub',
    id: `stub${i + 1}`,
    url: `https://picsum.photos/seed/hf-gif-${i + 1}/200/${height}`,
    stillUrl: `https://picsum.photos/seed/hf-gif-${i + 1}/200/${height}`,
    width: 200,
    height,
    title: `Placeholder ${i + 1}`,
  };
});

/** Dev provider (no `GIPHY_API_KEY`): fixed placeholder images, search filters by title number. */
@Injectable()
export class StubGifProvider implements GifProvider {
  async trending(limit: number, offset: number): Promise<ProviderGifPage> {
    return slice(STUB_GIFS, limit, offset);
  }

  async search(query: string, limit: number, offset: number): Promise<ProviderGifPage> {
    // Deterministic but query-dependent, so the picker visibly changes while typing.
    const shift = [...query].reduce((sum, c) => sum + c.charCodeAt(0), 0) % STUB_GIFS.length;
    return slice([...STUB_GIFS.slice(shift), ...STUB_GIFS.slice(0, shift)].slice(0, 20), limit, offset);
  }

  async byId(id: string): Promise<ProviderGif | null> {
    return STUB_GIFS.find((g) => g.id === id) ?? null;
  }
}

function slice(gifs: ProviderGif[], limit: number, offset: number): ProviderGifPage {
  const page = gifs.slice(offset, offset + limit);
  return { gifs: page, nextOffset: offset + limit < gifs.length ? offset + limit : null };
}
