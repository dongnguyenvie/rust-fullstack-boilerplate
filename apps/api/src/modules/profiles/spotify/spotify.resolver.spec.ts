import { GUARDS_METADATA } from '@nestjs/common/constants';
import { OAuthClient } from '@repo/core';
import type { MemberPrincipal } from '@core/auth/principals';
import { MemberAuthGuard } from '@core/guards/member-auth.guard';
import { SpotifyResolver } from './spotify.resolver';
import type { SpotifyService } from './spotify.service';

const OPERATIONS = [
  'myConnectedAccounts',
  'connectSpotify',
  'disconnectSpotify',
  'spotifyTopTracks',
  'searchSpotifyTracks',
  'setSpotifyAnthem',
] as const;

describe('SpotifyResolver', () => {
  const spotify = {
    mySpotify: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    topTracks: jest.fn(),
    searchTracks: jest.fn(),
    setAnthem: jest.fn(),
  };
  const member = { id: 'user-1' } as MemberPrincipal;
  let resolver: SpotifyResolver;

  // @MemberGuard() pulls in the auth guards' providers, so the resolver is built directly (ENG-444).
  beforeEach(() => {
    jest.clearAllMocks();
    resolver = new SpotifyResolver(spotify as unknown as SpotifyService);
  });

  it('PRO-165: myConnectedAccounts wraps the own Spotify (or null) in `spotify`', async () => {
    spotify.mySpotify.mockResolvedValueOnce(null);
    await expect(resolver.myConnectedAccounts(member)).resolves.toEqual({ spotify: null });
    expect(spotify.mySpotify).toHaveBeenCalledWith('user-1');
  });

  it('PRO-160 / PRO-164: connect returns `{ url }` for the client, disconnect `{ ok }`', async () => {
    spotify.connect.mockResolvedValue('https://accounts.spotify.com/authorize?x');
    await expect(resolver.connectSpotify(member, { client: OAuthClient.MOBILE })).resolves.toEqual({
      url: 'https://accounts.spotify.com/authorize?x',
    });
    expect(spotify.connect).toHaveBeenCalledWith('user-1', OAuthClient.MOBILE);
    spotify.disconnect.mockResolvedValue(true);
    await expect(resolver.disconnectSpotify(member)).resolves.toEqual({ ok: true });
  });

  it('PRO-162: top tracks and search wrap `tracks`; setSpotifyAnthem wraps `spotify`', async () => {
    spotify.topTracks.mockResolvedValue([{ id: 't1' }]);
    await expect(resolver.spotifyTopTracks(member)).resolves.toEqual({ tracks: [{ id: 't1' }] });
    spotify.searchTracks.mockResolvedValue([{ id: 't2' }]);
    await expect(resolver.searchSpotifyTracks(member, { query: 'den' })).resolves.toEqual({
      tracks: [{ id: 't2' }],
    });
    expect(spotify.searchTracks).toHaveBeenCalledWith('user-1', 'den');
    spotify.setAnthem.mockResolvedValue({ anthem: null });
    await expect(resolver.setSpotifyAnthem(member, { trackId: null })).resolves.toEqual({
      spotify: { anthem: null },
    });
    expect(spotify.setAnthem).toHaveBeenCalledWith('user-1', null);
  });

  it('ENG-69: every operation is a member operation', () => {
    for (const op of OPERATIONS) {
      expect(Reflect.getMetadata(GUARDS_METADATA, SpotifyResolver.prototype[op])).toContain(MemberAuthGuard);
    }
  });
});
