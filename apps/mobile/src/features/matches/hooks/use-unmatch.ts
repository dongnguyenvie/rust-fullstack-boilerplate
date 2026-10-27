import { useClient } from 'urql';
import { closeConversation } from '@/features/chat';
import { UnmatchDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { removeMatch, useMatches } from '../matches-store';

/** MAT-30, MAT-31: ends the match for both; nothing tells the other member. */
export function useUnmatch() {
  const client = useClient();
  const { refresh } = useMatches();
  const { pending, track } = usePending();
  const unmatch = (matchId: string): Promise<Result> =>
    track(async () => {
      const { data, error } = await client.mutation(UnmatchDocument, { input: { matchId } }).toPromise();
      // NOT_FOUND: already ended (the other side, or another device); it is gone either way.
      if (!data?.unmatch.ok && readApiError(error).code !== 'NOT_FOUND') return fail(readApiError(error));
      removeMatch(matchId);
      closeConversation({ matchId });
      void refresh(true);
      return ok();
    });
  return { unmatch, pending };
}
