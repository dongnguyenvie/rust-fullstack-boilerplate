import { useClient } from 'urql';
import { closeConversation } from '@/features/chat';
import { ExtendMatchDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { patchMatch, removeMatch, useMatches } from '../matches-store';

export type MatchExpiry = { expiresAt?: string | null; canExtend: boolean };

/**
 * MAT-64: the one free extend. `EXTEND_NOT_ALLOWED` (already extended, a message landed, or it is due)
 * and `NOT_FOUND` (it ended meanwhile) come back as failures after the list has been corrected.
 */
export function useExtendMatch() {
  const client = useClient();
  const { refresh } = useMatches();
  const { pending, track } = usePending();
  const extend = (matchId: string): Promise<Result<MatchExpiry>> =>
    track(async () => {
      const { data, error } = await client.mutation(ExtendMatchDocument, { input: { matchId } }).toPromise();
      if (data?.extendMatch) {
        const next = {
          expiresAt: data.extendMatch.match.expiresAt,
          canExtend: data.extendMatch.match.canExtend,
        };
        patchMatch(matchId, next);
        void refresh(true);
        return ok(next);
      }
      const failure = readApiError(error);
      if (failure.code === 'EXTEND_NOT_ALLOWED') {
        patchMatch(matchId, { canExtend: false });
        void refresh(true);
      } else if (failure.code === 'NOT_FOUND') {
        removeMatch(matchId);
        closeConversation({ matchId });
        void refresh(true);
      }
      return fail(failure);
    });
  return { extend, pending };
}
