import { createHash, randomBytes } from 'crypto';
import { OAuthClient, ProfileErrorCode } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import type { RedisService } from '@core/redis/redis.service';
import { decryptString, encryptString, setEncryptionKey } from '@core/crypto/aes-gcm.util';
import {
  buildConnectedAccount,
  createConfigFake,
  createPrismaMock,
  createRedisServiceFake,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { ProfileError } from '../profiles.errors';
import { SpotifyRevokedError, type SpotifyApi, type SpotifyTrack } from './spotify.api';
import { SpotifyService } from './spotify.service';

const REDIRECT = 'http://127.0.0.1:7001/api/oauth/spotify/callback';
const WEB = 'https://heartflint.test';
const HOUR = 3600_000;

const artist = (i: number) => ({
  id: `a${i}`,
  name: `Artist ${i}`,
  imageUrl: i % 2 ? `https://img.test/a${i}` : null,
});
const track = (id = 't1'): SpotifyTrack => ({
  id,
  title: 'Song',
  artists: ['Artist 1'],
  imageUrl: null,
  previewUrl: 'https://p.test/1',
});
const tokens = (o: Partial<{ accessToken: string; refreshToken: string | null; expiresAt: Date }> = {}) => ({
  accessToken: 'access-new',
  refreshToken: 'refresh-new',
  expiresAt: new Date(TEST_NOW.getTime() + HOUR),
  scopes: ['user-top-read'],
  ...o,
});

describe('SpotifyService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let api: { [K in Exclude<keyof SpotifyApi, 'name'>]: jest.Mock };
  let service: SpotifyService;

  /** A stored account whose tokens decrypt like the real ones. */
  const stored = (o: Parameters<typeof buildConnectedAccount>[0] = {}) =>
    buildConnectedAccount({
      userId: 'me',
      accessToken: encryptString('access-old'),
      refreshToken: encryptString('refresh-old'),
      ...o,
    });

  beforeAll(() => setEncryptionKey(randomBytes(32).toString('base64')));

  beforeEach(() => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    api = {
      authorizeUrl: jest.fn(
        ({ state }: { state: string }) => `https://accounts.spotify.test/authorize?state=${state}`,
      ),
      exchangeCode: jest.fn().mockResolvedValue(tokens()),
      refresh: jest.fn().mockResolvedValue(tokens()),
      me: jest.fn().mockResolvedValue({ id: 'spotify-me', displayName: 'Me on Spotify' }),
      topArtists: jest.fn().mockResolvedValue([artist(1), artist(2)]),
      topTracks: jest.fn().mockResolvedValue([track('t1'), track('t2')]),
      searchTracks: jest.fn().mockResolvedValue([track('t3')]),
      track: jest.fn().mockResolvedValue(track('t9')),
    };
    service = new SpotifyService(
      prisma,
      redis,
      createConfigFake({ 'spotify.redirectUri': REDIRECT, publicWebUrl: WEB }),
      api as unknown as SpotifyApi,
    );
  });

  afterEach(() => useRealClock());

  /** Runs `connect` and returns the state the authorize URL carries. */
  const connect = async (client = OAuthClient.WEB) => {
    await service.connect('me', client);
    return api.authorizeUrl.mock.calls.at(-1)![0] as {
      state: string;
      codeChallenge: string;
      redirectUri: string;
    };
  };

  describe('connect (PRO-160)', () => {
    it('PRO-160: keeps state + PKCE verifier in Redis for 10 min and sends an S256 challenge', async () => {
      const { state, codeChallenge, redirectUri } = await connect(OAuthClient.MOBILE);
      expect(state.startsWith(`${OAuthClient.MOBILE}.`)).toBe(true);
      expect(redirectUri).toBe(REDIRECT);
      const saved = await redis.getJson<{ userId: string; verifier: string; client: OAuthClient }>(
        `spotify:oauth:${state}`,
      );
      expect(saved).toMatchObject({ userId: 'me', client: OAuthClient.MOBILE });
      expect(codeChallenge).toBe(createHash('sha256').update(saved!.verifier).digest('base64url'));
      expect(await redis.getClient().ttl(`spotify:oauth:${state}`)).toBe(600);
    });

    it('PRO-160: every connect gets a fresh state and verifier', async () => {
      const a = await connect();
      const b = await connect();
      expect(a.state).not.toBe(b.state);
      expect(a.codeChallenge).not.toBe(b.codeChallenge);
    });
  });

  describe('handleCallback (PRO-160)', () => {
    it('PRO-160: exchanges the code with the verifier, stores encrypted tokens and top artists, redirects web to connected', async () => {
      const { state } = await connect();
      const saved = await redis.getJson<{ verifier: string }>(`spotify:oauth:${state}`);

      await expect(service.handleCallback({ code: 'c0de', state })).resolves.toBe(
        `${WEB}/app/profile?spotify=connected`,
      );

      expect(api.exchangeCode).toHaveBeenCalledWith({
        code: 'c0de',
        codeVerifier: saved!.verifier,
        redirectUri: REDIRECT,
      });
      expect(api.me).toHaveBeenCalledWith('access-new');
      expect(api.topArtists).toHaveBeenCalledWith('access-new', 10);
      const upsert = prisma.connectedAccount.upsert.mock.calls[0]![0];
      expect(upsert.where).toEqual({ userId_provider: { userId: 'me', provider: 'SPOTIFY' } });
      expect(upsert.create).toMatchObject({
        userId: 'me',
        provider: 'SPOTIFY',
        externalId: 'spotify-me',
        displayName: 'Me on Spotify',
        topArtists: [artist(1), artist(2)],
        tokenExpiresAt: tokens().expiresAt,
        refreshedAt: TEST_NOW,
      });
      expect(upsert.create.accessToken).not.toBe('access-new');
      expect(decryptString(upsert.create.accessToken as string)).toBe('access-new');
      expect(decryptString(upsert.create.refreshToken as string)).toBe('refresh-new');
      expect(await redis.get(`spotify:oauth:${state}`)).toBeNull();
    });

    it('PRO-160: a Spotify account connected to another member moves to this one', async () => {
      const { state } = await connect();
      await service.handleCallback({ code: 'c', state });
      expect(prisma.connectedAccount.deleteMany).toHaveBeenCalledWith({
        where: { provider: 'SPOTIFY', externalId: 'spotify-me', userId: { not: 'me' } },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('PRO-160: mobile state redirects back to the app scheme', async () => {
      const { state } = await connect(OAuthClient.MOBILE);
      await expect(service.handleCallback({ code: 'c', state })).resolves.toBe(
        'heartflint://spotify?result=connected',
      );
    });

    it('PRO-160: the state is single use', async () => {
      const { state } = await connect();
      await service.handleCallback({ code: 'c', state });
      await expect(service.handleCallback({ code: 'c', state })).resolves.toBe(
        `${WEB}/app/profile?spotify=failed`,
      );
      expect(api.exchangeCode).toHaveBeenCalledTimes(1);
    });

    it('PRO-160: unknown or missing state fails, keeping the client named in the state', async () => {
      await expect(
        service.handleCallback({ code: 'c', state: `${OAuthClient.MOBILE}.forged` }),
      ).resolves.toBe('heartflint://spotify?result=failed');
      await expect(service.handleCallback({ code: 'c' })).resolves.toBe(`${WEB}/app/profile?spotify=failed`);
      expect(api.exchangeCode).not.toHaveBeenCalled();
    });

    it('PRO-160: access_denied → denied, other errors or no code → failed', async () => {
      let { state } = await connect();
      await expect(service.handleCallback({ state, error: 'access_denied' })).resolves.toBe(
        `${WEB}/app/profile?spotify=denied`,
      );
      ({ state } = await connect(OAuthClient.MOBILE));
      await expect(service.handleCallback({ state, error: 'server_error' })).resolves.toBe(
        'heartflint://spotify?result=failed',
      );
      ({ state } = await connect());
      await expect(service.handleCallback({ state })).resolves.toBe(`${WEB}/app/profile?spotify=failed`);
      expect(api.exchangeCode).not.toHaveBeenCalled();
    });

    it('PRO-160: a failing Spotify exchange or a DB error never throws, it redirects to failed', async () => {
      let { state } = await connect();
      api.exchangeCode.mockRejectedValueOnce(new Error('HTTP 400'));
      await expect(service.handleCallback({ code: 'c', state })).resolves.toBe(
        `${WEB}/app/profile?spotify=failed`,
      );
      ({ state } = await connect());
      prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
      await expect(service.handleCallback({ code: 'c', state })).resolves.toBe(
        `${WEB}/app/profile?spotify=failed`,
      );
    });

    it('PRO-160: a Redis outage while reading the state fails gracefully', async () => {
      jest.spyOn(redis, 'getJson').mockRejectedValueOnce(new Error('redis down'));
      jest.spyOn(redis, 'del').mockRejectedValueOnce(new Error('redis down'));
      await expect(service.handleCallback({ code: 'c', state: 'WEB.x' })).resolves.toBe(
        `${WEB}/app/profile?spotify=failed`,
      );
    });
  });

  describe('mySpotify / publicSpotify (PRO-161, PRO-165)', () => {
    it('PRO-165: null when not connected', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(null);
      await expect(service.mySpotify('me')).resolves.toBeNull();
    });

    it('PRO-165: own view has display name, all stored artists, anthem and server-built Spotify links', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(
        stored({ topArtists: [artist(1)], anthem: track('t/1') as never }),
      );
      await expect(service.mySpotify('me')).resolves.toEqual({
        displayName: 'Listener',
        topArtists: [
          {
            id: 'a1',
            name: 'Artist 1',
            imageUrl: 'https://img.test/a1',
            spotifyUrl: 'https://open.spotify.com/artist/a1',
          },
        ],
        anthem: { ...track('t/1'), spotifyUrl: 'https://open.spotify.com/track/t%2F1' },
        connectedAt: TEST_NOW,
      });
    });

    it('PRO-161: malformed cached JSON reads as no artists and no anthem', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(
        stored({ topArtists: {} as never, anthem: [] as never }),
      );
      await expect(service.mySpotify('me')).resolves.toMatchObject({ topArtists: [], anthem: null });
    });

    it('PRO-161: others see the first 6 artists and the anthem, keyed by user id, in one query', async () => {
      const ten = Array.from({ length: 10 }, (_, i) => artist(i + 1));
      prisma.connectedAccount.findMany.mockResolvedValue([
        { userId: 'u1', topArtists: ten, anthem: null },
        { userId: 'u2', topArtists: [], anthem: track() },
      ] as never);
      const map = await service.publicSpotify(['u1', 'u2', 'u3']);
      expect(prisma.connectedAccount.findMany).toHaveBeenCalledTimes(1);
      expect(map.get('u1')!.topArtists.map((a) => a.id)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
      expect(map.get('u1')!.anthem).toBeNull();
      expect(map.get('u2')!.anthem).toMatchObject({
        id: 't1',
        spotifyUrl: 'https://open.spotify.com/track/t1',
      });
      expect(map.has('u3')).toBe(false);
    });

    it('PRO-165: no ids, no query', async () => {
      await expect(service.publicSpotify([])).resolves.toEqual(new Map());
      expect(prisma.connectedAccount.findMany).not.toHaveBeenCalled();
    });
  });

  describe('topTracks / searchTracks (PRO-162)', () => {
    it("PRO-162: top 20 tracks with the member's token, mapped with links", async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(stored());
      const result = await service.topTracks('me');
      expect(api.topTracks).toHaveBeenCalledWith('access-old', 20);
      expect(result).toEqual([
        { ...track('t1'), spotifyUrl: 'https://open.spotify.com/track/t1' },
        { ...track('t2'), spotifyUrl: 'https://open.spotify.com/track/t2' },
      ]);
    });

    it('PRO-162: search trims the query and an empty query returns nothing without calling Spotify', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(stored());
      await expect(service.searchTracks('me', '  den vau ')).resolves.toHaveLength(1);
      expect(api.searchTracks).toHaveBeenCalledWith('access-old', 'den vau', 20);
      await expect(service.searchTracks('me', '   ')).resolves.toEqual([]);
      expect(api.searchTracks).toHaveBeenCalledTimes(1);
    });

    it('PRO-162: SPOTIFY_NOT_CONNECTED without an account', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(null);
      await expect(service.topTracks('me')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_NOT_CONNECTED,
      });
      await expect(service.searchTracks('me', 'x')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_NOT_CONNECTED,
      });
      expect(api.topTracks).not.toHaveBeenCalled();
    });

    it('PRO-162: a Spotify failure becomes SPOTIFY_UNAVAILABLE', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(stored());
      api.topTracks.mockRejectedValueOnce(new Error('HTTP 503'));
      await expect(service.topTracks('me')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_UNAVAILABLE,
      });
      api.searchTracks.mockRejectedValueOnce(new Error('timeout'));
      await expect(service.searchTracks('me', 'x')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_UNAVAILABLE,
      });
    });
  });

  describe('token refresh (PRO-163)', () => {
    it('PRO-163: a token valid past the 60 s skew is used as is', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(
        stored({ tokenExpiresAt: new Date(TEST_NOW.getTime() + 61_000) }),
      );
      await service.topTracks('me');
      expect(api.refresh).not.toHaveBeenCalled();
    });

    it('PRO-163: an expiring token is refreshed with the refresh token before the call and the new tokens are stored', async () => {
      const row = stored({ tokenExpiresAt: new Date(TEST_NOW.getTime() + 30_000) });
      prisma.connectedAccount.findUnique.mockResolvedValue(row);
      await service.topTracks('me');
      expect(api.refresh).toHaveBeenCalledWith('refresh-old');
      const { where, data } = prisma.connectedAccount.update.mock.calls[0]![0];
      expect(where).toEqual({ id: row.id });
      expect(decryptString(data.accessToken as string)).toBe('access-new');
      expect(decryptString(data.refreshToken as string)).toBe('refresh-new');
      expect(data.tokenExpiresAt).toEqual(tokens().expiresAt);
      expect(api.topTracks).toHaveBeenCalledWith('access-new', 20);
    });

    it('PRO-163: a refresh without a new refresh token keeps the stored one', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(
        stored({ tokenExpiresAt: new Date(TEST_NOW.getTime() - HOUR) }),
      );
      api.refresh.mockResolvedValueOnce(tokens({ refreshToken: null }));
      await service.topTracks('me');
      expect(prisma.connectedAccount.update.mock.calls[0]![0].data).not.toHaveProperty('refreshToken');
    });

    it('PRO-163: invalid_grant disconnects the account → SPOTIFY_NOT_CONNECTED', async () => {
      const row = stored({ tokenExpiresAt: new Date(TEST_NOW.getTime() - HOUR) });
      prisma.connectedAccount.findUnique.mockResolvedValue(row);
      api.refresh.mockRejectedValueOnce(new SpotifyRevokedError('invalid_grant'));
      await expect(service.topTracks('me')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_NOT_CONNECTED,
      });
      expect(prisma.connectedAccount.deleteMany).toHaveBeenCalledWith({ where: { id: row.id } });
      expect(api.topTracks).not.toHaveBeenCalled();
    });

    it('PRO-163: an expired token without a refresh token disconnects → SPOTIFY_NOT_CONNECTED', async () => {
      const row = stored({ tokenExpiresAt: new Date(TEST_NOW.getTime() - HOUR), refreshToken: null });
      prisma.connectedAccount.findUnique.mockResolvedValue(row);
      await expect(service.setAnthem('me', 't1')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_NOT_CONNECTED,
      });
      expect(prisma.connectedAccount.deleteMany).toHaveBeenCalledWith({ where: { id: row.id } });
      expect(api.refresh).not.toHaveBeenCalled();
    });

    it('PRO-163: any other refresh failure keeps the account → SPOTIFY_UNAVAILABLE', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(
        stored({ tokenExpiresAt: new Date(TEST_NOW.getTime() - HOUR) }),
      );
      api.refresh.mockRejectedValueOnce(new Error('HTTP 500'));
      await expect(service.topTracks('me')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_UNAVAILABLE,
      });
      expect(prisma.connectedAccount.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('setAnthem (PRO-162)', () => {
    it('PRO-162: reads the track from Spotify and stores it', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(stored({ anthem: track('t9') as never }));
      const result = await service.setAnthem('me', 't9');
      expect(api.track).toHaveBeenCalledWith('access-old', 't9');
      expect(prisma.connectedAccount.update).toHaveBeenCalledWith({
        where: { userId_provider: { userId: 'me', provider: 'SPOTIFY' } },
        data: { anthem: track('t9') },
      });
      expect(result.anthem).toMatchObject({ id: 't9', spotifyUrl: 'https://open.spotify.com/track/t9' });
    });

    it('PRO-162: null (or no id) clears the anthem without calling Spotify', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(stored());
      for (const id of [null, undefined, '']) {
        await expect(service.setAnthem('me', id)).resolves.toMatchObject({ anthem: null });
      }
      expect(api.track).not.toHaveBeenCalled();
      expect(prisma.connectedAccount.update.mock.calls.every(([a]) => a.data.anthem === Prisma.DbNull)).toBe(
        true,
      );
    });

    it('PRO-162: an unknown track id → NOT_FOUND on trackId, nothing stored', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValue(stored());
      api.track.mockResolvedValueOnce(null);
      const error = await service.setAnthem('me', 'nope').catch((e: ProfileError) => e);
      expect(error).toMatchObject({ code: ProfileErrorCode.NOT_FOUND });
      expect((error as ProfileError).getResponse()).toMatchObject({ field: 'trackId' });
      expect(prisma.connectedAccount.update).not.toHaveBeenCalled();
    });

    it('PRO-162: SPOTIFY_NOT_CONNECTED without an account, SPOTIFY_UNAVAILABLE when Spotify fails', async () => {
      prisma.connectedAccount.findUnique.mockResolvedValueOnce(null);
      await expect(service.setAnthem('me', 't1')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_NOT_CONNECTED,
      });
      prisma.connectedAccount.findUnique.mockResolvedValue(stored());
      api.track.mockRejectedValueOnce(new Error('HTTP 502'));
      await expect(service.setAnthem('me', 't1')).rejects.toMatchObject({
        code: ProfileErrorCode.SPOTIFY_UNAVAILABLE,
      });
    });
  });

  describe('disconnect / purge (PRO-164, ACC-61)', () => {
    it('PRO-164: deletes the Spotify row and is idempotent', async () => {
      prisma.connectedAccount.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.disconnect('me')).resolves.toBe(true);
      await expect(service.disconnect('me')).resolves.toBe(true);
      expect(prisma.connectedAccount.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'me', provider: 'SPOTIFY' },
      });
    });

    it('ACC-61: a purged member loses every connected account; a DB error is swallowed', async () => {
      await service.onPurged({ userId: 'gone' } as never);
      expect(prisma.connectedAccount.deleteMany).toHaveBeenCalledWith({ where: { userId: 'gone' } });
      prisma.connectedAccount.deleteMany.mockRejectedValueOnce(new Error('db down'));
      await expect(service.onPurged({ userId: 'gone' } as never)).resolves.toBeUndefined();
    });
  });

  describe('refreshStale (PRO-163 daily job)', () => {
    it('PRO-163: re-reads top artists of accounts not refreshed for 7 days, oldest first', async () => {
      const row = stored();
      prisma.connectedAccount.findMany.mockResolvedValue([row]);
      api.topArtists.mockResolvedValueOnce([artist(5)]);
      await service.refreshStale();
      expect(prisma.connectedAccount.findMany).toHaveBeenCalledWith({
        where: { provider: 'SPOTIFY', refreshedAt: { lt: new Date(TEST_NOW.getTime() - 7 * 24 * HOUR) } },
        orderBy: { refreshedAt: 'asc' },
        take: 500,
      });
      expect(api.topArtists).toHaveBeenCalledWith('access-old', 10);
      expect(prisma.connectedAccount.update).toHaveBeenCalledWith({
        where: { id: row.id },
        data: { topArtists: [artist(5)], refreshedAt: TEST_NOW },
      });
    });

    it('PRO-163: refreshes an expired token first and skips a revoked account', async () => {
      const expired = stored({ id: 'expired', tokenExpiresAt: new Date(TEST_NOW.getTime() - HOUR) });
      const revoked = stored({ id: 'revoked', tokenExpiresAt: new Date(TEST_NOW.getTime() - HOUR) });
      prisma.connectedAccount.findMany.mockResolvedValue([expired, revoked]);
      api.refresh
        .mockResolvedValueOnce(tokens())
        .mockRejectedValueOnce(new SpotifyRevokedError('invalid_grant'));
      await service.refreshStale();
      expect(api.topArtists).toHaveBeenCalledTimes(1);
      expect(api.topArtists).toHaveBeenCalledWith('access-new', 10);
      expect(prisma.connectedAccount.deleteMany).toHaveBeenCalledWith({ where: { id: 'revoked' } });
    });

    it('PRO-163: one failing account does not stop the others; a failing query does nothing', async () => {
      prisma.connectedAccount.findMany.mockResolvedValue([stored({ id: 'bad' }), stored({ id: 'good' })]);
      api.topArtists.mockRejectedValueOnce(new Error('HTTP 429')).mockResolvedValueOnce([artist(1)]);
      await expect(service.refreshStale()).resolves.toBeUndefined();
      expect(prisma.connectedAccount.update).toHaveBeenCalledTimes(1);
      expect(prisma.connectedAccount.update.mock.calls[0]![0].where).toEqual({ id: 'good' });

      prisma.connectedAccount.findMany.mockRejectedValueOnce(new Error('db down'));
      await expect(service.refreshStale()).resolves.toBeUndefined();
      expect(api.topArtists).toHaveBeenCalledTimes(2);
    });
  });
});
