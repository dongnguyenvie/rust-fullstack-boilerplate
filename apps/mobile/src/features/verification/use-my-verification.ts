import { useCallback } from 'react';
import { useQuery } from 'urql';
import { readApiError } from '@/core/graphql';
import { MyVerificationDocument } from '@/graphql';

/** MOD-63: the member's verification state; refetched on demand. */
export function useMyVerification() {
  const [result, refetch] = useQuery({ query: MyVerificationDocument, requestPolicy: 'cache-and-network' });
  return {
    verification: result.data?.myVerification.verification ?? null,
    loading: result.fetching && !result.data,
    error: result.error && !result.data ? readApiError(result.error) : null,
    reload: useCallback(() => refetch({ requestPolicy: 'network-only' }), [refetch]),
  };
}
