import { ErrorCode } from '@repo/core';
import { useMutation, useQuery } from 'villus';
import { ExtendMatchDocument, MatchDocument } from '~/graphql';
import { operationFailure, WebErrorCode, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useItsAMatch } from './use-its-a-match';
import { computed, watch } from 'vue';

/**
 * One match (MAT-13: the push target; also the match profile with Unmatch,
 * MAT-30), refetched when a match changes (MAT-31), and its one "Extend 24 h"
 * (MAT-67).
 */
export function useMatch(id: () => string) {
  const itsAMatch = useItsAMatch();
  const query = useQuery({ query: MatchDocument, variables: () => ({ input: { id: id() } }) });
  const match = computed(() => query.data.value?.match.match ?? null);
  const failure = computed(() => (query.error.value ? operationFailure(query.error.value) : null));
  const gone = computed(() => failure.value?.code === ErrorCode.NOT_FOUND);

  watch(itsAMatch.version, () => void query.execute());

  const extendMutation = useMutation(ExtendMatchDocument);

  async function extend(): Promise<ApiFailure | null> {
    const { data, error } = await extendMutation.execute({ input: { matchId: id() } });
    if (error || !data) {
      const extendFailure = operationFailure(error);
      // The match may have changed (extended by the other member, a message, or ended).
      if (extendFailure.code !== WebErrorCode.NETWORK) void query.execute();
      return extendFailure;
    }
    query.data.value = { match: data.extendMatch };
    itsAMatch.changed();
    return null;
  }

  return {
    match,
    loading: query.isFetching,
    failure,
    gone,
    refresh: () => query.execute(),
    extend,
    extending: extendMutation.isFetching,
  };
}
