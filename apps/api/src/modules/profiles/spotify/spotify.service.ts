import { createHash, randomBytes } from 'crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ProfileErrorCode } from '@repo/core';
import { Prisma, type ConnectedAccount } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { decryptString, encryptString } from '@core/crypto/aes-gcm.util';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.constants';
import { ProfileError } from '../profiles.errors';
import { SPOTIFY_RULES } from '../profiles.constants';
import { SPOTIFY_API, SpotifyRevokedError, type SpotifyApi, type SpotifyArtist, type SpotifyTokens, type SpotifyTrack } from './spotify.api';
import {
  MySpotify,
  OAuthClient,
  PublicSpotify,
  SpotifyArtistOutput,
  SpotifyTrackOutput,
} from './dtos/spotify.dto';

const PROVIDER = 'SPOTIFY';
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_REDIRECT_URI = 'http://127.0.0.1:7001/api/oauth/spotify/callback';
const MOBILE_RETURN_URL = 'heartflint://spotify';

/** What the callback hands back to the app (PRO-160). */
export type SpotifyConnectResult = 'connected' | 'denied' | 'failed';

interface OAuthState {
  userId: string;
  verifier: string;
  client: OAuthClient;
}

const base64url = (buf: Buffer) => buf.toString('base64url');

/**
 * Spotify connection (PRO-160..167): OAuth with PKCE run by the API, tokens
 * encrypted at rest and refreshed here, top artists cached on the row and the
 * member's chosen anthem. Clients only ever see names, images and links.
 */
@Injectable()
export class SpotifyService {
  private readonly logger = new Logger(SpotifyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
    @Inject(SPOTIFY_API) private readonly api: SpotifyApi,
  ) {}

  /** PRO-160: authorize URL; `state` carries the client so even a lost state can send the member back. */
  async connect(userId: string, client: OAuthClient): Promise<string> {
    const verifier = base64url(randomBytes(32));
    const state = `${client}.${base64url(randomBytes(24))}`;
    await this.redis.setJson<OAuthState>(this.stateKey(state), { userId, verifier, client }, SPOTIFY_RULES.stateTtlS);
    return this.api.authorizeUrl({
      state,
      codeChallenge: base64url(createHash('sha256').update(verifier).digest()),
      redirectUri: this.redirectUri(),
    });
  }

  /** The OAuth callback: stores the account and returns where to send the browser. Never throws. */
  async handleCallback(query: { code?: string; state?: string; error?: string }): Promise<string> {
    const client = query.state?.startsWith(`${OAuthClient.MOBILE}.`) ? OAuthClient.MOBILE : OAuthClient.WEB;
    const saved = query.state ? await this.redis.getJson<OAuthState>(this.stateKey(query.state)).catch(() => null) : null;
    if (query.state) await this.redis.del(this.stateKey(query.state)).catch(() => undefined);
    if (!saved) return this.returnUrl(client, 'failed');
    if (query.error || !query.code) return this.returnUrl(saved.client, query.error === 'access_denied' ? 'denied' : 'failed');
    try {
      const tokens = await this.api.exchangeCode({ code: query.code, codeVerifier: saved.verifier, redirectUri: this.redirectUri() });
      const me = await this.api.me(tokens.accessToken);
      const artists = await this.api.topArtists(tokens.accessToken, SPOTIFY_RULES.topArtistsStored);
      await this.store(saved.userId, me, tokens, artists);
      return this.returnUrl(saved.client, 'connected');
    } catch (error) {
      this.logger.warn(`Spotify connect for ${saved.userId} failed: ${(error as Error).message}`);
      return this.returnUrl(saved.client, 'failed');
    }
  }

  async mySpotify(userId: string): Promise<MySpotify | null> {
    const row = await this.account(userId);
    if (!row) return null;
    return {
      displayName: row.displayName,
      topArtists: toArtists(row.topArtists),
      anthem: toAnthem(row.anthem),
      connectedAt: row.createdAt,
    };
  }

  /** PRO-161 / PRO-165: what others see, keyed by user id; members without Spotify are absent. Fixed query count. */
  async publicSpotify(userIds: string[]): Promise<Map<string, PublicSpotify>> {
    const result = new Map<string, PublicSpotify>();
    if (!userIds.length) return result;
    const rows = await this.prisma.connectedAccount.findMany({
      where: { userId: { in: userIds }, provider: PROVIDER },
      select: { userId: true, topArtists: true, anthem: true },
    });
    for (const row of rows) {
      result.set(row.userId, {
        topArtists: toArtists(row.topArtists).slice(0, SPOTIFY_RULES.topArtistsShown),
        anthem: toAnthem(row.anthem),
      });
    }
    return result;
  }

  async topTracks(userId: string): Promise<SpotifyTrackOutput[]> {
    const token = await this.accessToken(userId);
    return (await this.call(() => this.api.topTracks(token, SPOTIFY_RULES.topTracks))).map(toTrackOutput);
  }

  async searchTracks(userId: string, query: string): Promise<SpotifyTrackOutput[]> {
    const token = await this.accessToken(userId);
    const q = query.trim();
    if (!q) return [];
    return (await this.call(() => this.api.searchTracks(token, q, SPOTIFY_RULES.searchLimit))).map(toTrackOutput);
  }

  /** PRO-162: the track is read from Spotify so only real ids are stored; null clears. */
  async setAnthem(userId: string, trackId: string | null | undefined): Promise<MySpotify> {
    const token = await this.accessToken(userId);
    let anthem: SpotifyTrack | null = null;
    if (trackId) {
      anthem = await this.call(() => this.api.track(token, trackId));
      if (!anthem) throw new ProfileError(ProfileErrorCode.NOT_FOUND, { field: 'trackId' });
    }
    await this.prisma.connectedAccount.update({
      where: { userId_provider: { userId, provider: PROVIDER } },
      data: { anthem: anthem ? (anthem as unknown as Prisma.InputJsonValue) : Prisma.DbNull },
    });
    return (await this.mySpotify(userId))!;
  }

  /** PRO-164: the row and every cached artist and track go at once. Idempotent. */
  async disconnect(userId: string): Promise<boolean> {
    await this.prisma.connectedAccount.deleteMany({ where: { userId, provider: PROVIDER } });
    return true;
  }

  /** PRO-163: daily, re-reads top artists of accounts not refreshed for 7 days. */
  @Cron(CronExpression.EVERY_DAY_AT_4AM, { waitForCompletion: true })
  async refreshStale(): Promise<void> {
    const cutoff = new Date(Date.now() - SPOTIFY_RULES.refreshAfterDays * DAY_MS);
    const rows = await this.prisma.connectedAccount
      .findMany({ where: { provider: PROVIDER, refreshedAt: { lt: cutoff } }, orderBy: { refreshedAt: 'asc' }, take: 500 })
      .catch((error: Error) => {
        this.logger.error(`Spotify refresh query failed: ${error.message}`);
        return [] as ConnectedAccount[];
      });
    for (const row of rows) {
      try {
        const token = await this.fresh(row);
        if (!token) continue;
        const artists = await this.api.topArtists(token, SPOTIFY_RULES.topArtistsStored);
        await this.prisma.connectedAccount.update({
          where: { id: row.id },
          data: { topArtists: artists as unknown as Prisma.InputJsonValue, refreshedAt: new Date() },
        });
      } catch (error) {
        this.logger.warn(`Spotify refresh for ${row.userId} failed: ${(error as Error).message}`);
      }
    }
  }

  /** ACC-61 */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.connectedAccount.deleteMany({ where: { userId } });
    } catch (error) {
      this.logger.error(`Connected accounts purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  /** PRO-160: one Spotify account belongs to one member; connecting it elsewhere moves it. */
  private async store(userId: string, me: { id: string; displayName: string | null }, tokens: SpotifyTokens, artists: SpotifyArtist[]) {
    const data = {
      externalId: me.id,
      displayName: me.displayName,
      accessToken: encryptString(tokens.accessToken),
      refreshToken: tokens.refreshToken ? encryptString(tokens.refreshToken) : null,
      tokenExpiresAt: tokens.expiresAt,
      scopes: tokens.scopes,
      topArtists: artists as unknown as Prisma.InputJsonValue,
      refreshedAt: new Date(),
    };
    await this.prisma.$transaction([
      this.prisma.connectedAccount.deleteMany({ where: { provider: PROVIDER, externalId: me.id, userId: { not: userId } } }),
      this.prisma.connectedAccount.upsert({
        where: { userId_provider: { userId, provider: PROVIDER } },
        create: { userId, provider: PROVIDER, ...data },
        update: data,
      }),
    ]);
  }

  private async accessToken(userId: string): Promise<string> {
    const row = await this.account(userId);
    if (!row) throw new ProfileError(ProfileErrorCode.SPOTIFY_NOT_CONNECTED);
    const token = await this.call(() => this.fresh(row));
    if (!token) throw new ProfileError(ProfileErrorCode.SPOTIFY_NOT_CONNECTED);
    return token;
  }

  /** PRO-163: refreshes an expiring token; a revoked grant disconnects the account and returns null. */
  private async fresh(row: ConnectedAccount): Promise<string | null> {
    if (row.tokenExpiresAt.getTime() - SPOTIFY_RULES.tokenSkewMs > Date.now()) return decryptString(row.accessToken);
    if (!row.refreshToken) {
      await this.prisma.connectedAccount.deleteMany({ where: { id: row.id } });
      return null;
    }
    try {
      const tokens = await this.api.refresh(decryptString(row.refreshToken));
      await this.prisma.connectedAccount.update({
        where: { id: row.id },
        data: {
          accessToken: encryptString(tokens.accessToken),
          ...(tokens.refreshToken ? { refreshToken: encryptString(tokens.refreshToken) } : {}),
          tokenExpiresAt: tokens.expiresAt,
        },
      });
      return tokens.accessToken;
    } catch (error) {
      if (!(error instanceof SpotifyRevokedError)) throw error;
      await this.prisma.connectedAccount.deleteMany({ where: { id: row.id } });
      return null;
    }
  }

  private account(userId: string) {
    return this.prisma.connectedAccount.findUnique({ where: { userId_provider: { userId, provider: PROVIDER } } });
  }

  /** Spotify failures become `SPOTIFY_UNAVAILABLE`; domain errors pass through. */
  private async call<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof ProfileError) throw error;
      this.logger.warn(`Spotify call failed: ${(error as Error).message}`);
      throw new ProfileError(ProfileErrorCode.SPOTIFY_UNAVAILABLE);
    }
  }

  private redirectUri(): string {
    return this.config.get<string>('SPOTIFY_REDIRECT_URI') || DEFAULT_REDIRECT_URI;
  }

  private returnUrl(client: OAuthClient, result: SpotifyConnectResult): string {
    if (client === OAuthClient.MOBILE) return `${MOBILE_RETURN_URL}?result=${result}`;
    const origin = this.config.get<string>('publicWebUrl') || 'http://localhost:3000';
    return `${origin}/app/profile?spotify=${result}`;
  }

  private stateKey(state: string) {
    return `spotify:oauth:${state}`;
  }
}

const artistUrl = (id: string) => `https://open.spotify.com/artist/${encodeURIComponent(id)}`;
const trackUrl = (id: string) => `https://open.spotify.com/track/${encodeURIComponent(id)}`;

function toArtists(json: Prisma.JsonValue): SpotifyArtistOutput[] {
  const list = Array.isArray(json) ? (json as unknown as SpotifyArtist[]) : [];
  return list.map((a) => ({ id: a.id, name: a.name, imageUrl: a.imageUrl ?? null, spotifyUrl: artistUrl(a.id) }));
}

function toTrackOutput(t: SpotifyTrack): SpotifyTrackOutput {
  return {
    id: t.id,
    title: t.title,
    artists: t.artists,
    imageUrl: t.imageUrl ?? null,
    previewUrl: t.previewUrl ?? null,
    spotifyUrl: trackUrl(t.id),
  };
}

function toAnthem(json: Prisma.JsonValue | null): SpotifyTrackOutput | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  return toTrackOutput(json as unknown as SpotifyTrack);
}
