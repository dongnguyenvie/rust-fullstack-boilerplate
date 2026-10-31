import { ErrorCode } from '@repo/core';
import { unmatch as endMatch } from '~/core/api/__generated__/member/matches/matches';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { useItsAMatch } from './use-its-a-match';
import { ref } from 'vue';

/** Unmatch (MAT-30..32): silent for the other member, cannot be undone; the match leaves every open list. */
export function useUnmatch() {
  const pending = ref(false);
  const itsAMatch = useItsAMatch();

  async function unmatch(matchId: string): Promise<ApiFailure | null> {
    pending.value = true;
    try {
      await endMatch(matchId);
    } catch (error) {
      const failure = errorFailure(error);
      // NOT_FOUND: already ended (by the other member, or in another tab) — the outcome is the same.
      if (failure.code !== ErrorCode.NOT_FOUND) return failure;
    } finally {
      pending.value = false;
    }
    itsAMatch.removed(matchId);
    return null;
  }

  return { unmatch, pending };
}
