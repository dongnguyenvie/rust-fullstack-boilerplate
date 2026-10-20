import { createConfigFake, TEST_NOW, useFixedClock, useRealClock } from '@test/index';
import { SPOTIFY_SCOPES, SpotifyRevokedError, SpotifyWebApi, StubSpotifyApi } from './spotify.api';

const json = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  }) as unknown as Response;

const apiTrack = (id: string) => ({
  id,
  name: `Song ${id}`,
  artists: [{ name: 'A' }, { name: 'B' }],
  album: {
    images: [
      { url: 'big', width: 640 },
      { url: 'small', width: 64 },
      { url: 'mid', width: 300 },
    ],
  },
  preview_url: null,
});

describe('SpotifyWebApi (PRO-160, PRO-163, PRO-167)', () => {
  let fetchMock: jest.SpyInstance;
  let values: Record<string, unknown>;
  let api: SpotifyWebApi;

  beforeEach(() => {
    useFixedClock();
    fetchMock = jest.spyOn(global, 'fetch');
    values = { 'spotify.clientId': 'client-1' };
    api = new SpotifyWebApi(createConfigFake(values));
  });

  afterEach(() => {
    fetchMock.mockRestore();
    useRealClock();
  });

  /** The form body of the n-th fetch, as a plain object. */
  const form = (n = 0) => Object.fromEntries(fetchMock.mock.calls[n][1].body as URLSearchParams);

  it('PRO-160: authorize URL asks only user-top-read with an S256 challenge', () => {
    const url = new URL(api.authorizeUrl({ state: 'WEB.s', codeChallenge: 'ch', redirectUri: 'http://cb' }));
    expect(url.origin + url.pathname).toBe('https://accounts.spotify.com/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'client-1',
      scope: 'user-top-read',
      redirect_uri: 'http://cb',
      state: 'WEB.s',
      code_challenge_method: 'S256',
      code_challenge: 'ch',
    });
  });

  it('PRO-160: code exchange posts the verifier as a public client and maps the tokens', async () => {
    fetchMock.mockResolvedValue(
      json(200, { access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: 'user-top-read x' }),
    );
    await expect(
      api.exchangeCode({ code: 'c', codeVerifier: 'v', redirectUri: 'http://cb' }),
    ).resolves.toEqual({
      accessToken: 'at',
      refreshToken: 'rt',
      expiresAt: new Date(TEST_NOW.getTime() + 3600_000),
      scopes: ['user-top-read', 'x'],
    });
    expect(fetchMock.mock.calls[0][0]).toBe('https://accounts.spotify.com/api/token');
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
    expect(form()).toEqual({
      grant_type: 'authorization_code',
      code: 'c',
      redirect_uri: 'http://cb',
      code_verifier: 'v',
      client_id: 'client-1',
    });
  });

  it('PRO-167: with SPOTIFY_CLIENT_SECRET the token call uses Basic auth', async () => {
    values['spotify.clientSecret'] = 'shh';
    fetchMock.mockResolvedValue(json(200, { access_token: 'at', expires_in: 60 }));
    const tokens = await api.refresh('rt');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      `Basic ${Buffer.from('client-1:shh').toString('base64')}`,
    );
    expect(form()).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'rt' });
    expect(tokens).toMatchObject({ refreshToken: null, scopes: SPOTIFY_SCOPES });
  });

  it('PRO-163: invalid_grant on a refresh is a SpotifyRevokedError; other failures are plain errors', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { error: 'invalid_grant' }));
    await expect(api.refresh('rt')).rejects.toBeInstanceOf(SpotifyRevokedError);

    fetchMock.mockResolvedValueOnce(json(400, { error: 'invalid_grant' }));
    const onExchange = await api
      .exchangeCode({ code: 'c', codeVerifier: 'v', redirectUri: 'r' })
      .catch((e: Error) => e);
    expect(onExchange).not.toBeInstanceOf(SpotifyRevokedError);
    expect((onExchange as Error).message).toContain('HTTP 400');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: jest.fn().mockRejectedValue(new Error('not json')),
    });
    await expect(api.refresh('rt')).rejects.not.toBeInstanceOf(SpotifyRevokedError);
  });

  it('PRO-161: me and top artists (medium_term) with the bearer token; image is the smallest ≥ 160 px', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { id: 'me', display_name: null })).mockResolvedValueOnce(
      json(200, {
        items: [
          {
            id: 'a1',
            name: 'One',
            images: [
              { url: 'big', width: 640 },
              { url: 'mid', width: 320 },
              { url: 'tiny', width: 64 },
            ],
          },
          { id: 'a2', name: 'Two', images: [{ url: 'tiny', width: 64 }] },
          { id: 'a3', name: 'Three' },
        ],
      }),
    );
    await expect(api.me('tok')).resolves.toEqual({ id: 'me', displayName: null });
    await expect(api.topArtists('tok', 10)).resolves.toEqual([
      { id: 'a1', name: 'One', imageUrl: 'mid' },
      { id: 'a2', name: 'Two', imageUrl: 'tiny' },
      { id: 'a3', name: 'Three', imageUrl: null },
    ]);
    expect(fetchMock.mock.calls[0]).toEqual([
      'https://api.spotify.com/v1/me',
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    ]);
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://api.spotify.com/v1/me/top/artists?limit=10&time_range=medium_term',
    );
  });

  it('PRO-162: top tracks, search and track map title, artists, album image and preview', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { items: [apiTrack('t1')] }))
      .mockResolvedValueOnce(json(200, { tracks: { items: [apiTrack('t2')] } }))
      .mockResolvedValueOnce(json(200, { ...apiTrack('t/3'), preview_url: 'https://p' }));
    const mapped = { id: 't1', title: 'Song t1', artists: ['A', 'B'], imageUrl: 'mid', previewUrl: null };
    await expect(api.topTracks('tok', 20)).resolves.toEqual([mapped]);
    await expect(api.searchTracks('tok', 'đen vâu', 20)).resolves.toEqual([
      { ...mapped, id: 't2', title: 'Song t2' },
    ]);
    await expect(api.track('tok', 't/3')).resolves.toMatchObject({ id: 't/3', previewUrl: 'https://p' });
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.spotify.com/v1/me/top/tracks?limit=20&time_range=medium_term',
    );
    const search = new URL(fetchMock.mock.calls[1][0] as string);
    expect(Object.fromEntries(search.searchParams)).toEqual({ q: 'đen vâu', type: 'track', limit: '20' });
    expect(fetchMock.mock.calls[2][0]).toBe('https://api.spotify.com/v1/tracks/t%2F3');
  });

  it('PRO-162: an unknown track (404 / 400) is null; other HTTP errors throw with the status', async () => {
    fetchMock
      .mockResolvedValueOnce(json(404, {}))
      .mockResolvedValueOnce(json(400, {}))
      .mockResolvedValueOnce(json(500, {}));
    await expect(api.track('tok', 'x')).resolves.toBeNull();
    await expect(api.track('tok', 'x')).resolves.toBeNull();
    await expect(api.track('tok', 'x')).rejects.toMatchObject({ status: 500 });
    fetchMock.mockResolvedValueOnce(json(401, {}));
    await expect(api.topTracks('tok', 20)).rejects.toMatchObject({ status: 401 });
  });
});

describe('StubSpotifyApi (PRO-167)', () => {
  const stub = new StubSpotifyApi();

  it('PRO-167: authorize URL goes straight back to the callback with code=stub and the state', () => {
    const url = new URL(
      stub.authorizeUrl({
        state: 'WEB.s',
        codeChallenge: 'c',
        redirectUri: 'http://127.0.0.1:7001/api/oauth/spotify/callback',
      }),
    );
    expect(url.pathname).toBe('/api/oauth/spotify/callback');
    expect(Object.fromEntries(url.searchParams)).toEqual({ code: 'stub', state: 'WEB.s' });
  });

  it('PRO-167: fixed tokens, account, artists and tracks; search filters, track looks up by id', async () => {
    await expect(stub.exchangeCode()).resolves.toMatchObject({
      accessToken: 'stub',
      refreshToken: 'stub',
      scopes: SPOTIFY_SCOPES,
    });
    await expect(stub.refresh()).resolves.toMatchObject({ accessToken: 'stub' });
    await expect(stub.me()).resolves.toEqual({ id: 'stub-user', displayName: 'Stub Listener' });
    await expect(stub.topArtists('t', 3)).resolves.toHaveLength(3);
    await expect(stub.topTracks('t', 20)).resolves.toHaveLength(6);
    await expect(stub.searchTracks('t', 'TAYLOR', 20)).resolves.toEqual([
      expect.objectContaining({ title: 'Cruel Summer' }),
    ]);
    await expect(stub.track('t', 'stub-track-1')).resolves.toMatchObject({ id: 'stub-track-1' });
    await expect(stub.track('t', 'nope')).resolves.toBeNull();
  });
});
