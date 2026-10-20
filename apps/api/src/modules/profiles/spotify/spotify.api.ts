import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** DI token for the PRO-167 Spotify client: the Web API when `SPOTIFY_CLIENT_ID` is set, else the dev stub. */
export const SPOTIFY_API = 'SPOTIFY_API';

/** PRO-160: the only scope asked for. */
export const SPOTIFY_SCOPES = ['user-top-read'];

export interface SpotifyTokens {
  accessToken: string;
  /** Spotify may omit it on a refresh; keep the stored one then. */
  refreshToken: string | null;
  expiresAt: Date;
  scopes: string[];
}

export interface SpotifyArtist {
  id: string;
  name: string;
  imageUrl: string | null;
}

export interface SpotifyTrack {
  id: string;
  title: string;
  artists: string[];
  imageUrl: string | null;
  previewUrl: string | null;
}

/** A refresh refused with `invalid_grant`: the member removed the app (PRO-163). */
export class SpotifyRevokedError extends Error {}

export interface SpotifyApi {
  readonly name: string;
  authorizeUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(input: { code: string; codeVerifier: string; redirectUri: string }): Promise<SpotifyTokens>;
  refresh(refreshToken: string): Promise<SpotifyTokens>;
  me(accessToken: string): Promise<{ id: string; displayName: string | null }>;
  topArtists(accessToken: string, limit: number): Promise<SpotifyArtist[]>;
  topTracks(accessToken: string, limit: number): Promise<SpotifyTrack[]>;
  searchTracks(accessToken: string, query: string, limit: number): Promise<SpotifyTrack[]>;
  /** Null when the id is unknown. */
  track(accessToken: string, id: string): Promise<SpotifyTrack | null>;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
}

interface ApiImage {
  url: string;
  width?: number | null;
}

interface ApiArtist {
  id: string;
  name: string;
  images?: ApiImage[];
}

interface ApiTrack {
  id: string;
  name: string;
  artists?: { name: string }[];
  album?: { images?: ApiImage[] };
  preview_url?: string | null;
}

/** Smallest image at least 160 px wide, else the largest. */
function pickImage(images: ApiImage[] | undefined): string | null {
  if (!images?.length) return null;
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find((i) => (i.width ?? 0) >= 160) ?? sorted[sorted.length - 1])?.url ?? null;
}

function toTrack(t: ApiTrack): SpotifyTrack {
  return {
    id: t.id,
    title: t.name,
    artists: (t.artists ?? []).map((a) => a.name),
    imageUrl: pickImage(t.album?.images),
    previewUrl: t.preview_url ?? null,
  };
}

/** Spotify Web API, Authorization Code with PKCE (PRO-160). Tokens never leave the server. */
@Injectable()
export class SpotifyWebApi implements SpotifyApi {
  readonly name = 'spotify';
  private readonly logger = new Logger(SpotifyWebApi.name);
  private readonly accounts = 'https://accounts.spotify.com';
  private readonly api = 'https://api.spotify.com/v1';
  private readonly timeoutMs = 5000;

  constructor(private readonly config: ConfigService) {}

  private get clientId(): string {
    return this.config.get<string>('spotify.clientId') ?? '';
  }

  authorizeUrl({
    state,
    codeChallenge,
    redirectUri,
  }: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }) {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      scope: SPOTIFY_SCOPES.join(' '),
      redirect_uri: redirectUri,
      state,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
    });
    return `${this.accounts}/authorize?${params}`;
  }

  exchangeCode({
    code,
    codeVerifier,
    redirectUri,
  }: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }) {
    return this.token({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
  }

  async refresh(refreshToken: string) {
    return this.token({ grant_type: 'refresh_token', refresh_token: refreshToken });
  }

  async me(accessToken: string) {
    const body = await this.get<{ id: string; display_name?: string | null }>(accessToken, '/me');
    return { id: body.id, displayName: body.display_name ?? null };
  }

  async topArtists(accessToken: string, limit: number) {
    const body = await this.get<{ items: ApiArtist[] }>(
      accessToken,
      `/me/top/artists?limit=${limit}&time_range=medium_term`,
    );
    return body.items.map((a) => ({ id: a.id, name: a.name, imageUrl: pickImage(a.images) }));
  }

  async topTracks(accessToken: string, limit: number) {
    const body = await this.get<{ items: ApiTrack[] }>(
      accessToken,
      `/me/top/tracks?limit=${limit}&time_range=medium_term`,
    );
    return body.items.map(toTrack);
  }

  async searchTracks(accessToken: string, query: string, limit: number) {
    const params = new URLSearchParams({ q: query, type: 'track', limit: String(limit) });
    const body = await this.get<{ tracks: { items: ApiTrack[] } }>(accessToken, `/search?${params}`);
    return body.tracks.items.map(toTrack);
  }

  async track(accessToken: string, id: string) {
    try {
      return toTrack(await this.get<ApiTrack>(accessToken, `/tracks/${encodeURIComponent(id)}`));
    } catch (error) {
      if ((error as { status?: number }).status === 404 || (error as { status?: number }).status === 400)
        return null;
      throw error;
    }
  }

  /** Public client (PKCE) unless `SPOTIFY_CLIENT_SECRET` is set, then Basic auth as a confidential client. */
  private async token(form: Record<string, string>): Promise<SpotifyTokens> {
    const secret = this.config.get<string>('spotify.clientSecret');
    const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (secret)
      headers.Authorization = `Basic ${Buffer.from(`${this.clientId}:${secret}`).toString('base64')}`;
    const response = await fetch(`${this.accounts}/api/token`, {
      method: 'POST',
      headers,
      body: new URLSearchParams({ ...form, client_id: this.clientId }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === 'invalid_grant' && form.grant_type === 'refresh_token')
        throw new SpotifyRevokedError('invalid_grant');
      throw new Error(`Spotify token request failed with HTTP ${response.status} ${body.error ?? ''}`);
    }
    const body = (await response.json()) as TokenResponse;
    return {
      accessToken: body.access_token,
      refreshToken: body.refresh_token ?? null,
      expiresAt: new Date(Date.now() + body.expires_in * 1000),
      scopes: body.scope ? body.scope.split(' ') : SPOTIFY_SCOPES,
    };
  }

  private async get<T>(accessToken: string, path: string): Promise<T> {
    const response = await fetch(`${this.api}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      this.logger.warn(`Spotify ${path.split('?')[0]} failed with HTTP ${response.status}`);
      throw Object.assign(new Error(`Spotify request failed with HTTP ${response.status}`), {
        status: response.status,
      });
    }
    return (await response.json()) as T;
  }
}

const STUB_ARTISTS: SpotifyArtist[] = [
  'Đen Vâu',
  'Sơn Tùng M-TP',
  'Taylor Swift',
  'Hoàng Thùy Linh',
  'The Weeknd',
  'Mỹ Tâm',
  'Billie Eilish',
  'Vũ.',
].map((name, i) => ({
  id: `stub-artist-${i + 1}`,
  name,
  imageUrl: `https://picsum.photos/seed/artist${i + 1}/300`,
}));

const STUB_TRACKS: SpotifyTrack[] = (
  [
    ['Mang Tiền Về Cho Mẹ', 'Đen Vâu'],
    ['Hãy Trao Cho Anh', 'Sơn Tùng M-TP'],
    ['Cruel Summer', 'Taylor Swift'],
    ['See Tình', 'Hoàng Thùy Linh'],
    ['Blinding Lights', 'The Weeknd'],
    ['Đông Kiếm Em', 'Vũ.'],
  ] as const
).map(([title, artist], i) => ({
  id: `stub-track-${i + 1}`,
  title,
  artists: [artist],
  imageUrl: `https://picsum.photos/seed/track${i + 1}/300`,
  previewUrl: null,
}));

/**
 * Development Spotify (PRO-167): the authorize URL goes straight back to the
 * callback with `code=stub`, and every call returns fixed artists and tracks.
 */
@Injectable()
export class StubSpotifyApi implements SpotifyApi {
  readonly name = 'stub';

  authorizeUrl({ state, redirectUri }: { state: string; codeChallenge: string; redirectUri: string }) {
    return `${redirectUri}?${new URLSearchParams({ code: 'stub', state })}`;
  }

  async exchangeCode() {
    return this.tokens();
  }

  async refresh() {
    return this.tokens();
  }

  async me() {
    return { id: 'stub-user', displayName: 'Stub Listener' };
  }

  async topArtists(_token: string, limit: number) {
    return STUB_ARTISTS.slice(0, limit);
  }

  async topTracks(_token: string, limit: number) {
    return STUB_TRACKS.slice(0, limit);
  }

  async searchTracks(_token: string, query: string, limit: number) {
    const q = query.toLowerCase();
    return STUB_TRACKS.filter((t) => `${t.title} ${t.artists.join(' ')}`.toLowerCase().includes(q)).slice(
      0,
      limit,
    );
  }

  async track(_token: string, id: string) {
    return STUB_TRACKS.find((t) => t.id === id) ?? null;
  }

  private tokens(): SpotifyTokens {
    return {
      accessToken: 'stub',
      refreshToken: 'stub',
      expiresAt: new Date(Date.now() + 3600_000),
      scopes: SPOTIFY_SCOPES,
    };
  }
}
