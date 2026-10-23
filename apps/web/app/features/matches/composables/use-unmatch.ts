import { ErrorCode } from '@repo/core';
import { useMutation } from 'villus';
import { UnmatchDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useItsAMatch } from './use-its-a-match';

/** Unmatch (MAT-30..32): silent for the other member, cannot be undone; the match leaves every open list. */
export function useUnmatch() {
  const mutation = useMutation(UnmatchDocument);
  const itsAMatch = useItsAMatch();

  async function unmatch(matchId: string): Promise<ApiFailure | null> {
    const { error } = await mutation.execute({ input: { matchId } });
    // NOT_FOUND: already ended (by the other member, or in another tab) — the outcome is the same.
    const failure = error && operationFailure(error);
    if (failure && failure.code !== ErrorCode.NOT_FOUND) return failure;
    itsAMatch.removed(matchId);
    return null;
  }

  return { unmatch, pending: mutation.isFetching };
}
