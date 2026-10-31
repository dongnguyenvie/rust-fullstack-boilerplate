import { readApiError } from '@/core/api';
import { useMatch } from '@/core/api/__generated__/matches/matches';
import { useMyPhotos } from '@/core/api/__generated__/photos/photos';
import { celebrationPayload, type Celebration } from '../celebrate';

/** "It's a match": the payload the swipe or `matchCreated` carried, else `match(id)` (push deep link, MAT-13), and my first photo. */
export function useCelebration(matchId: string) {
  const known = celebrationPayload(matchId);
  const fetched = useMatch(matchId, { query: { enabled: !known } });
  const mine = useMyPhotos();
  const match: Celebration | undefined = known ?? fetched.data?.match;
  return {
    match,
    myPhoto: mine.data?.photos?.[0]?.url,
    loading: !match && (fetched.isFetching || !fetched.error),
    error: !match && fetched.error ? readApiError(fetched.error) : null,
  };
}
