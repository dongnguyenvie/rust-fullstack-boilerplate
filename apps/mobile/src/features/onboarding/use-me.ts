import { useQuery } from 'urql';
import { MeDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';

/** The one `me` document (ENG-230): onboarding, profile and settings all read the member through it. */
export function useMe() {
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MeDocument,
    requestPolicy: 'cache-and-network',
  });
  const me = data?.me.me ?? null;
  return {
    me,
    loading: fetching && !me,
    error: me ? null : error ? readApiError(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
