import { useQuery } from 'urql';
import { SearchSpotifyTracksDocument, SpotifyTopTracksDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';

/** PRO-162: the member's top tracks, or catalog search results while `search` is not empty; nothing loads while closed. */
export function useSpotifyTracks(open: boolean, search: string) {
  const searching = search.length > 0;
  const [top] = useQuery({
    query: SpotifyTopTracksDocument,
    pause: !open,
    requestPolicy: 'cache-and-network',
  });
  const [found] = useQuery({
    query: SearchSpotifyTracksDocument,
    variables: { input: { query: search } },
    pause: !open || !searching,
    requestPolicy: 'cache-first',
  });
  const result = searching ? found : top;
  return {
    tracks: (searching ? found.data?.searchSpotifyTracks.tracks : top.data?.spotifyTopTracks.tracks) ?? [],
    loading: result.fetching,
    error: result.error ? readApiError(result.error) : null,
  };
}
