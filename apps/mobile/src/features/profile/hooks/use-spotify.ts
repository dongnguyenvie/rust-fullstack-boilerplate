import { OAuthClient } from '@repo/core';
import * as WebBrowser from 'expo-web-browser';
import { useCallback } from 'react';
import { useClient, useQuery } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import {
  ConnectSpotifyDocument,
  DisconnectSpotifyDocument,
  MyConnectedAccountsDocument,
  SetSpotifyAnthemDocument,
} from '@/graphql';
import type { MySpotifyFieldsFragment } from '@/graphql';
import { reportError } from '@/core/observability';
import { LINK_SCHEME } from '@/core/brand';

/** Where the API sends the auth session back (PRO-160). */
const SPOTIFY_RETURN_URL = `${LINK_SCHEME}://spotify`;

export type SpotifyConnectOutcome = 'connected' | 'denied' | 'cancelled';

/** PRO-160..165: the connected Spotify account, connect / disconnect and the anthem. */
export function useSpotify() {
  const client = useClient();
  const [{ data, fetching }] = useQuery({
    query: MyConnectedAccountsDocument,
    requestPolicy: 'cache-and-network',
  });
  const { pending, track } = usePending();

  const reload = useCallback(
    () => client.query(MyConnectedAccountsDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
    [client],
  );

  /** Opens Spotify's consent page in an auth session; the result comes back on `<scheme>://spotify?result=`. */
  const connect = (): Promise<Result<SpotifyConnectOutcome>> =>
    track(async () => {
      try {
        const started = await client
          .mutation(ConnectSpotifyDocument, { input: { client: OAuthClient.MOBILE } })
          .toPromise();
        if (!started.data) return fail(readApiError(started.error));
        const session = await WebBrowser.openAuthSessionAsync(
          started.data.connectSpotify.url,
          SPOTIFY_RETURN_URL,
        );
        if (session.type !== 'success') return ok('cancelled');
        const match = /[?&]result=([a-z]+)/.exec(session.url);
        const result = match?.[1];
        await reload();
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
      const result = await client.mutation(DisconnectSpotifyDocument, {}).toPromise();
      await reload();
      return result.error ? fail(readApiError(result.error)) : ok();
    });

  /** PRO-162: `null` clears the anthem. */
  const setAnthem = (trackId: string | null): Promise<Result> =>
    track(async () => {
      const result = await client.mutation(SetSpotifyAnthemDocument, { input: { trackId } }).toPromise();
      await reload();
      return result.error ? fail(readApiError(result.error)) : ok();
    });

  const spotify: MySpotifyFieldsFragment | null = data?.myConnectedAccounts.spotify ?? null;
  return { spotify, loading: fetching && !data, pending, connect, disconnect, setAnthem };
}
