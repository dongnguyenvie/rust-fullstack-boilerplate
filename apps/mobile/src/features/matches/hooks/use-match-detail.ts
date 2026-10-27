import { useQuery } from 'urql';
import { MatchDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';
import { findMatch, useMatches } from '../matches-store';

/** A match's profile: from the list when it is there, else `match(id)` (a push, another tab). */
export function useMatchDetail(matchId: string) {
  // Subscribed to the list so an unmatch or an extend elsewhere shows here at once.
  useMatches();
  const listed = findMatch(matchId);
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MatchDocument,
    variables: { input: { id: matchId } },
    pause: !!listed,
    requestPolicy: 'cache-first',
  });
  return {
    match: listed ?? data?.match.match,
    loading: !listed && fetching && !data,
    error: !listed && !data && error ? readApiError(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
