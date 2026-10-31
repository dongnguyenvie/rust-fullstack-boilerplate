import { searchSpotifyTracks, spotifyTopTracks } from '~/core/api/__generated__/member/profiles/profiles';
import type { SpotifyTrack } from '~/core/api/__generated__/member/models';
import { errorFailure, type ActionResult } from '~/core/api/api-errors';

/** PRO-162: tracks to pick the anthem from: my top tracks, or a Spotify catalog search. */
export function useSpotifyTracks() {
  async function topTracks(): Promise<ActionResult<SpotifyTrack[]>> {
    try {
      return { data: (await spotifyTopTracks()).tracks ?? [], failure: null };
    } catch (error) {
      return { data: null, failure: errorFailure(error) };
    }
  }

  async function searchTracks(query: string): Promise<ActionResult<SpotifyTrack[]>> {
    try {
      return { data: (await searchSpotifyTracks({ query })).tracks ?? [], failure: null };
    } catch (error) {
      return { data: null, failure: errorFailure(error) };
    }
  }

  return { topTracks, searchTracks };
}
