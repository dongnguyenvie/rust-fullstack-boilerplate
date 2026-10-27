import { useQuery } from 'urql';
import { MatchDocument, MyPhotosDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';
import { celebrationPayload, type Celebration } from '../celebrate';

/** "It's a match": the payload the swipe or `matchCreated` carried, else `match(id)` (push deep link, MAT-13), and my first photo. */
export function useCelebration(matchId: string) {
  const known = celebrationPayload(matchId);
  const [fetched] = useQuery({
    query: MatchDocument,
    variables: { input: { id: matchId } },
    pause: !!known,
    requestPolicy: 'cache-first',
  });
  const [mine] = useQuery({ query: MyPhotosDocument, requestPolicy: 'cache-first' });
  const match: Celebration | undefined = known ?? fetched.data?.match.match;
  return {
    match,
    myPhoto: mine.data?.myPhotos.photos[0]?.url,
    loading: !match && (fetched.fetching || !fetched.error),
    error: !match && fetched.error ? readApiError(fetched.error) : null,
  };
}
