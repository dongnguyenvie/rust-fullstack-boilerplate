import { OAuthClient } from '@repo/core';
import * as WebBrowser from 'expo-web-browser';
import { useMemo } from 'react';
import { attempt, fail, ok, usePending, type Result } from '@/core/api';
import {
  connectSpotify,
  disconnectSpotify,
  setSpotifyAnthem,
  useMyConnectedAccounts,
} from '@/core/api/__generated__/profiles/profiles';
import { reportError } from '@/core/observability';
import { LINK_SCHEME } from '@/core/brand';
import type { MySpotifyFields } from '../types';

/** Where the API sends the auth session back (PRO-160). */
const SPOTIFY_RETURN_URL = `${LINK_SCHEME}://spotify`;

export type SpotifyConnectOutcome = 'connected' | 'denied' | 'cancelled';

/** PRO-160..165: the connected Spotify account, connect / disconnect and the anthem. */
export function useSpotify() {
  const q = useMyConnectedAccounts();
  const { refetch } = q;
  const { pending, track } = usePending();

  /** Opens Spotify's consent page in an auth session; the result comes back on `<scheme>://spotify?result=`. */
  const connect = (): Promise<Result<SpotifyConnectOutcome>> =>
    track(async () => {
      try {
        const started = await attempt(() => connectSpotify({ client: OAuthClient.MOBILE }));
        if (!started.ok) return started;
        const session = await WebBrowser.openAuthSessionAsync(started.value.url, SPOTIFY_RETURN_URL);
        if (session.type !== 'success') return ok('cancelled');
        const match = /[?&]result=([a-z]+)/.exec(session.url);
        const result = match?.[1];
        await refetch();
        return result === 'connected' || result === 'denied'
          ? ok(result)
          : fail({ code: 'SPOTIFY_CONNECT_FAILED' });
      } catch (e) {
        reportError(e, 'profile.spotify.connect');
        return fail({ code: 'SPOTIFY_CONNECT_FAILED' });
      }
    });

  const disconnect = (): Promise<Result> =>
    track(async () => {
      const result = await attempt(disconnectSpotify);
      await refetch();
      return result.ok ? ok() : result;
    });

  /** PRO-162: `null` clears the anthem. */
  const setAnthem = (trackId: string | null): Promise<Result> =>
    track(async () => {
      const result = await attempt(() => setSpotifyAnthem({ trackId }));
      await refetch();
      return result.ok ? ok() : result;
    });

  const raw = q.data?.spotify ?? null;
  const spotify = useMemo<MySpotifyFields | null>(
    () => (raw ? { ...raw, topArtists: raw.topArtists ?? [] } : null),
    [raw],
  );
  return { spotify, loading: q.isPending, pending, connect, disconnect, setAnthem };
}
