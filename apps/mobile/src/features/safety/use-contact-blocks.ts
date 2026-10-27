import { useQuery } from 'urql';
import { ContactBlocksDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';

/** SAF-52: how many contacts are blocked and when they were last synced. */
export function useContactBlocks() {
  const [{ data, fetching, error }, refetch] = useQuery({
    query: ContactBlocksDocument,
    requestPolicy: 'cache-and-network',
  });
  return {
    summary: data?.contactBlocks.summary ?? null,
    loading: fetching && !data,
    error: !data && error ? readApiError(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
