import { useQueryClient } from '@tanstack/react-query';
import { attempt, ok, readApiError, usePending, type UpdateDiscoverySettingsInput } from '@/core/api';
import {
  getMyDiscoverySettingsQueryKey,
  updateDiscoverySettings,
  useMyDiscoverySettings,
} from '@/core/api/__generated__/profiles/profiles';
import type { ProfileError, ProfileResult } from '../profile-error';

/** PRO-50..56: read and save the discovery settings; each committed change is saved at once. */
export function useDiscoverySettings() {
  const queryClient = useQueryClient();
  const q = useMyDiscoverySettings();
  const { pending, track } = usePending();
  const save = (input: UpdateDiscoverySettingsInput): Promise<ProfileResult> =>
    track(async () => {
      const result = await attempt(() => updateDiscoverySettings(input));
      if (!result.ok) return result;
      queryClient.setQueryData(getMyDiscoverySettingsQueryKey(), result.value);
      return ok();
    });
  return {
    settings: q.data?.settings ?? null,
    loading: q.isPending,
    error: q.data ? null : q.error ? readApiError<ProfileError>(q.error) : null,
    reload: () => q.refetch(),
    save,
    pending,
  };
}
