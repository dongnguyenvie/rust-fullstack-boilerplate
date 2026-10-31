import { useQueryClient } from '@tanstack/react-query';
import { attempt, ok, usePending, type UpdateProfileInput } from '@/core/api';
import { getMyProfileQueryKey, updateProfile } from '@/core/api/__generated__/profiles/profiles';
import { getMyCardPreviewQueryKey } from '@/core/api/__generated__/discovery/discovery';
import type { ProfileResult } from '../profile-error';

/** Partial save (PRO-38a): send only changed fields; null or '' clears one. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { pending, track } = usePending();
  const save = (input: UpdateProfileInput): Promise<ProfileResult> =>
    track(async () => {
      const result = await attempt(() => updateProfile(input));
      if (!result.ok) return result;
      queryClient.setQueryData(getMyProfileQueryKey(), result.value);
      void queryClient.invalidateQueries({ queryKey: getMyCardPreviewQueryKey() });
      return ok();
    });
  return { save, pending };
}
