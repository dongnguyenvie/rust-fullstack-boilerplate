import { readApiError } from '@/core/api';
import { useSearchSpotifyTracks, useSpotifyTopTracks } from '@/core/api/__generated__/profiles/profiles';

/** PRO-162: the member's top tracks, or catalog search results while `search` is not empty; nothing loads while closed. */
export function useSpotifyTracks(open: boolean, search: string) {
  const searching = search.length > 0;
  const top = useSpotifyTopTracks({ query: { enabled: open } });
  const found = useSearchSpotifyTracks({ query: search }, { query: { enabled: open && searching } });
  const result = searching ? found : top;
  return {
    tracks: result.data?.tracks ?? [],
    loading: result.isFetching,
    error: result.error ? readApiError(result.error) : null,
  };
}
