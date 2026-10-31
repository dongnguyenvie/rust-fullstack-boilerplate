import { readApiError } from '@/core/api';
import { useMyVerification as useMyVerificationQuery } from '@/core/api/__generated__/moderation/moderation';

/** MOD-63: the member's verification state; refetched on demand. */
export function useMyVerification() {
  const query = useMyVerificationQuery({ query: { staleTime: 0 } });
  const data = query.data;
  return {
    verification: data?.verification ?? null,
    loading: query.isPending,
    error: query.error && !data ? readApiError(query.error) : null,
    reload: () => query.refetch(),
  };
}
