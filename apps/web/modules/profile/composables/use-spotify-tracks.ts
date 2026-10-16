import {
  SearchSpotifyTracksDocument,
  SpotifyTopTracksDocument,
  type SpotifyTrackFieldsFragment,
} from '~/graphql';
import { useGraphQLClient } from '~/core/graphql/composables/use-graphql-client';
import { operationFailure, type ActionResult } from '~/core/graphql/graphql-errors';

/** PRO-162: tracks to pick the anthem from: my top tracks, or a Spotify catalog search. */
export function useSpotifyTracks() {
  const client = useGraphQLClient();

  async function topTracks(): Promise<ActionResult<SpotifyTrackFieldsFragment[]>> {
    const { data, error } = await client.executeQuery({ query: SpotifyTopTracksDocument });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.spotifyTopTracks.tracks, failure: null };
  }

  async function searchTracks(query: string): Promise<ActionResult<SpotifyTrackFieldsFragment[]>> {
    const { data, error } = await client.executeQuery({
      query: SearchSpotifyTracksDocument,
      variables: { input: { query } },
    });
    if (error || !data) return { data: null, failure: operationFailure(error) };
    return { data: data.searchSpotifyTracks.tracks, failure: null };
  }

  return { topTracks, searchTracks };
}
