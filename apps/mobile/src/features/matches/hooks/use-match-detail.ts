import { readApiError } from '@/core/api';
import { useMatch } from '@/core/api/__generated__/matches/matches';
import { findMatch, useMatches } from '../matches-store';
import type { Match } from '../types';

/** A match's profile: from the list when it is there, else `match(id)` (a push, another tab). */
export function useMatchDetail(matchId: string) {
  // Subscribed to the list so an unmatch or an extend elsewhere shows here at once.
  useMatches();
  const listed = findMatch(matchId);
  const q = useMatch(matchId, { query: { enabled: !listed } });
  const match: Match | undefined = listed ?? q.data?.match;
  return {
    match,
    loading: !listed && q.isPending,
    error: !listed && !q.data && q.error ? readApiError(q.error) : null,
    reload: () => q.refetch(),
  };
}
