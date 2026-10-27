import { AuthProvider } from '@repo/core';
import { useQuery } from 'urql';
import { readApiError } from '@/core/graphql';
import { useMe } from '@/features/onboarding';
import { MyIdentitiesDocument } from '@/graphql';

/** Account email and linked sign-in methods (ACC-20..23). */
export function useSettingsMe() {
  const { me, loading: meLoading, error: meError, reload: reloadMe } = useMe();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MyIdentitiesDocument,
    requestPolicy: 'cache-and-network',
  });
  return {
    email: me?.email ?? null,
    identities: data?.myIdentities.identities ?? [],
    phone: data?.myIdentities.identities.find((i) => i.provider === AuthProvider.PHONE)?.phone ?? null,
    loading: (fetching && !data) || meLoading,
    error: data && me ? null : error ? readApiError(error) : meError,
    reload: () => {
      reloadMe();
      refetch({ requestPolicy: 'network-only' });
    },
  };
}
