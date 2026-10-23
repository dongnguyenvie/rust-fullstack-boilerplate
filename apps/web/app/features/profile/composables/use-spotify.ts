import { ErrorCode } from '@repo/core';
import { useMutation, useQuery } from 'villus';
import {
  ConnectSpotifyDocument,
  DisconnectSpotifyDocument,
  MyConnectedAccountsDocument,
  OAuthClient,
  SetSpotifyAnthemDocument,
  type MySpotifyFieldsFragment,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { computed, ref } from 'vue';

/**
 * The member's Spotify connection (PRO-160..166). Connect is a full-page
 * redirect to the authorize URL the API builds (PKCE runs server-side); the API
 * sends the browser back to `/app/profile?spotify=<result>`.
 */
export function useSpotify() {
  const spotify = ref<MySpotifyFieldsFragment | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);
  const failure = ref<ApiFailure | null>(null);

  const query = useQuery({ query: MyConnectedAccountsDocument, fetchOnMount: false });
  const connectMutation = useMutation(ConnectSpotifyDocument);
  const disconnectMutation = useMutation(DisconnectSpotifyDocument);
  const anthemMutation = useMutation(SetSpotifyAnthemDocument);

  const connecting = ref(false);
  const busy = computed(
    () => connecting.value || disconnectMutation.isFetching.value || anthemMutation.isFetching.value,
  );

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    const { data, error } = await query.execute();
    if (error || !data) {
      loadFailure.value = operationFailure(error);
      return loadFailure.value;
    }
    spotify.value = data.myConnectedAccounts.spotify ?? null;
    return null;
  }

  async function connect(): Promise<ApiFailure | null> {
    failure.value = null;
    connecting.value = true;
    const { data, error } = await connectMutation.execute({ input: { client: OAuthClient.WEB } });
    if (error || !data) {
      connecting.value = false;
      failure.value = operationFailure(error);
      return failure.value;
    }
    // Stays "connecting" until the browser leaves the page.
    window.location.assign(data.connectSpotify.url);
    return null;
  }

  async function disconnect(): Promise<ApiFailure | null> {
    failure.value = null;
    const { error } = await disconnectMutation.execute();
    if (error) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    spotify.value = null;
    return null;
  }

  /** PRO-162: `null` clears the anthem. */
  async function setAnthem(trackId: string | null): Promise<ApiFailure | null> {
    failure.value = null;
    const { data, error } = await anthemMutation.execute({ input: { trackId } });
    if (error || !data) {
      failure.value = operationFailure(error);
      if (failure.value.code === ErrorCode.SPOTIFY_NOT_CONNECTED) spotify.value = null;
      return failure.value;
    }
    spotify.value = data.setSpotifyAnthem.spotify;
    return null;
  }

  return {
    spotify,
    loadFailure,
    failure,
    busy,
    connecting,
    loading: query.isFetching,
    refresh,
    connect,
    disconnect,
    setAnthem,
  };
}
