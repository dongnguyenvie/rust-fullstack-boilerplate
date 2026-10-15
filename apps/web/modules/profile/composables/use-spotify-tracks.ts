import { getActiveClient, type Client } from 'villus';
import {
  SearchSpotifyTracksDocument,
  SpotifyTopTracksDocument,
  type SearchSpotifyTracksQuery,
  type SpotifyTopTracksQuery,
  type SpotifyTrackFieldsFragment,
} from '~/graphql';
import { operationFailure, type ActionResult } from '~/core/graphql/graphql-errors';

/** PRO-162: tracks to pick the anthem from: my top tracks, or a Spotify catalog search. */
export function useSpotifyTracks() {
  const client = getActiveClient() as Client;

  async function topTracks(): Promise<ActionResult<SpotifyTrackFieldsFragment[]>> {
    const { data, error } = await client.executeQuery<SpotifyTopTracksQuery>({ query: SpotifyTopTracksDocument, cachePolicy: 'network-only' });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.spotifyTopTracks.tracks, failure: null };
  }

  async function searchTracks(query: string): Promise<ActionResult<SpotifyTrackFieldsFragment[]>> {
    const { data, error } = await client.executeQuery<SearchSpotifyTracksQuery>({
      query: SearchSpotifyTracksDocument,
      variables: { input: { query } },
      cachePolicy: 'network-only',
    });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.searchSpotifyTracks.tracks, failure: null };
  }

  return { topTracks, searchTracks };
}
