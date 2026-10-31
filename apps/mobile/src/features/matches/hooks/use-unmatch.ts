import { closeConversation } from '@/features/chat';
import { attempt, fail, ok, usePending, type Result } from '@/core/api';
import { unmatch as endMatch } from '@/core/api/__generated__/matches/matches';
import { removeMatch, useMatches } from '../matches-store';

/** MAT-30, MAT-31: ends the match for both; nothing tells the other member. */
export function useUnmatch() {
  const { refresh } = useMatches();
  const { pending, track } = usePending();
  const unmatch = (matchId: string): Promise<Result> =>
    track(async () => {
      const result = await attempt(() => endMatch(matchId));
      // NOT_FOUND: already ended (the other side, or another device); it is gone either way.
      if (!result.ok && result.error.code !== 'NOT_FOUND') return fail(result.error);
      removeMatch(matchId);
      closeConversation({ matchId });
      void refresh(true);
      return ok();
    });
  return { unmatch, pending };
}
