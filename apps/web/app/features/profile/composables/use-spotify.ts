import { ErrorCode } from '@repo/core';
import {
  connectSpotify,
  disconnectSpotify,
  myConnectedAccounts,
  setSpotifyAnthem,
} from '~/core/api/__generated__/member/profiles/profiles';
import type { MySpotify } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { computed, ref } from 'vue';

/** `MySpotify` with the top artists always a list and an absent anthem as `null`. */
export type SpotifyConnection = Omit<MySpotify, 'topArtists' | 'anthem'> & {
  topArtists: NonNullable<MySpotify['topArtists']>;
  anthem: MySpotify['anthem'] | null;
};

function normalize(spotify: MySpotify): SpotifyConnection {
  return { ...spotify, topArtists: spotify.topArtists ?? [], anthem: spotify.anthem ?? null };
}

/**
 * The member's Spotify connection (PRO-160..166). Connect is a full-page
 * redirect to the authorize URL the API builds (PKCE runs server-side); the API
 * sends the browser back to `/app/profile?spotify=<result>`.
 */
export function useSpotify() {
  const spotify = ref<SpotifyConnection | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);
  const failure = ref<ApiFailure | null>(null);

  const loading = ref(false);
  const connecting = ref(false);
  const working = ref(false);
  const busy = computed(() => connecting.value || working.value);

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    loading.value = true;
    try {
      const { spotify: connected } = await myConnectedAccounts();
      spotify.value = connected ? normalize(connected) : null;
      return null;
    } catch (error) {
      loadFailure.value = errorFailure(error);
      return loadFailure.value;
    } finally {
      loading.value = false;
    }
  }

  async function connect(): Promise<ApiFailure | null> {
    failure.value = null;
    connecting.value = true;
    try {
      const { url } = await connectSpotify({ client: 'WEB' });
      // Stays "connecting" until the browser leaves the page.
      window.location.assign(url);
      return null;
    } catch (error) {
      connecting.value = false;
      failure.value = errorFailure(error);
      return failure.value;
    }
  }

  async function disconnect(): Promise<ApiFailure | null> {
    failure.value = null;
    working.value = true;
    try {
      await disconnectSpotify();
      spotify.value = null;
      return null;
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      working.value = false;
    }
  }

  /** PRO-162: `null` clears the anthem. */
  async function setAnthem(trackId: string | null): Promise<ApiFailure | null> {
    failure.value = null;
    working.value = true;
    try {
      spotify.value = normalize((await setSpotifyAnthem({ trackId })).spotify);
      return null;
    } catch (error) {
      failure.value = errorFailure(error);
      if (failure.value.code === ErrorCode.SPOTIFY_NOT_CONNECTED) spotify.value = null;
      return failure.value;
    } finally {
      working.value = false;
    }
  }

  return {
    spotify,
    loadFailure,
    failure,
    busy,
    connecting,
    loading,
    refresh,
    connect,
    disconnect,
    setAnthem,
  };
}
