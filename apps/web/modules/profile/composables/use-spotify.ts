import { useMutation, useQuery } from 'villus';
import {
  ConnectSpotifyDocument,
  DisconnectSpotifyDocument,
  MyConnectedAccountsDocument,
  OAuthClient,
  SetSpotifyAnthemDocument,
  type MySpotifyFieldsFragment,
} from '~/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';

/**
 * The member's Spotify connection (PRO-160..166). Connect is a full-page
 * redirect to the authorize URL the API builds (PKCE runs server-side); the API
 * sends the browser back to `/app/profile?spotify=<result>`.
 */
export function useSpotify() {
  const spotify = ref<MySpotifyFieldsFragment | null>(null);
  const loadFailed = ref(false);
  const lastError = ref<string | null>(null);

  const query = useQuery({ query: MyConnectedAccountsDocument, fetchOnMount: false });
  const connectMutation = useMutation(ConnectSpotifyDocument);
  const disconnectMutation = useMutation(DisconnectSpotifyDocument);
  const anthemMutation = useMutation(SetSpotifyAnthemDocument);

  const connecting = ref(false);
  const busy = computed(() => connecting.value || disconnectMutation.isFetching.value || anthemMutation.isFetching.value);

  async function load(): Promise<boolean> {
    loadFailed.value = false;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = true;
      return false;
    }
    spotify.value = data.myConnectedAccounts.spotify ?? null;
    return true;
  }

  async function connect(): Promise<void> {
    lastError.value = null;
    connecting.value = true;
    const { data, error } = await connectMutation.execute({ input: { client: OAuthClient.WEB } });
    if (error || !data) {
      connecting.value = false;
      lastError.value = operationFailure(error!).code;
      return;
    }
    // Stays "connecting" until the browser leaves the page.
    window.location.assign(data.connectSpotify.url);
  }

  async function disconnect(): Promise<boolean> {
    lastError.value = null;
    const { error } = await disconnectMutation.execute();
    if (error) {
      lastError.value = operationFailure(error).code;
      return false;
    }
    spotify.value = null;
    return true;
  }

  /** PRO-162: `null` clears the anthem. */
  async function setAnthem(trackId: string | null): Promise<boolean> {
    lastError.value = null;
    const { data, error } = await anthemMutation.execute({ input: { trackId } });
    if (error || !data) {
      const code = operationFailure(error!).code;
      lastError.value = code;
      if (code === 'SPOTIFY_NOT_CONNECTED') spotify.value = null;
      return false;
    }
    spotify.value = data.setSpotifyAnthem.spotify;
    return true;
  }

  return { spotify, loadFailed, lastError, busy, connecting, loading: query.isFetching, load, connect, disconnect, setAnthem };
}
