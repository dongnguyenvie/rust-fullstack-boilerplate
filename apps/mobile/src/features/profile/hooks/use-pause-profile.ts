import { useQueryClient } from '@tanstack/react-query';
import { attempt, ok, usePending } from '@/core/api';
import {
  getMyProfileQueryKey,
  pauseProfile,
  resumeProfile,
} from '@/core/api/__generated__/profiles/profiles';
import type { ProfileResult } from '../profile-error';

/** PRO-60..64: pause hides the member from Discover; matches and chats keep working. */
export function usePauseProfile() {
  const queryClient = useQueryClient();
  const { pending, track } = usePending();
  const setPaused = (paused: boolean): Promise<ProfileResult> =>
    track(async () => {
      const result = await attempt(paused ? pauseProfile : resumeProfile);
      if (!result.ok) return result;
      queryClient.setQueryData(getMyProfileQueryKey(), result.value);
      return ok();
    });
  return { setPaused, pending };
}
