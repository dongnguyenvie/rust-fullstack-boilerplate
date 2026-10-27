import { useClient, useQuery } from 'urql';
import { MyDiscoverySettingsDocument, UpdateDiscoverySettingsDocument } from '@/graphql';
import type { UpdateDiscoverySettingsInput } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import type { ProfileError, ProfileResult } from '../profile-error';

/** PRO-50..56: read and save the discovery settings; each committed change is saved at once. */
export function useDiscoverySettings() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MyDiscoverySettingsDocument,
    requestPolicy: 'cache-and-network',
  });
  const { pending, track } = usePending();
  const save = (input: UpdateDiscoverySettingsInput): Promise<ProfileResult> =>
    track(async () => {
      const result = await client.mutation(UpdateDiscoverySettingsDocument, { input }).toPromise();
      return result.data ? ok() : fail(readApiError<ProfileError>(result.error));
    });
  return {
    settings: data?.myDiscoverySettings.settings ?? null,
    loading: fetching && !data,
    error: data ? null : error ? readApiError<ProfileError>(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
    save,
    pending,
  };
}
