import { readApiError } from '@/core/api';
import { useContactBlocks as useContactBlocksQuery } from '@/core/api/__generated__/safety/safety';

/** SAF-52: how many contacts are blocked and when they were last synced. */
export function useContactBlocks() {
  const q = useContactBlocksQuery();
  return {
    summary: q.data?.summary ?? null,
    loading: q.isPending,
    error: !q.data && q.error ? readApiError(q.error) : null,
    reload: () => q.refetch(),
  };
}
