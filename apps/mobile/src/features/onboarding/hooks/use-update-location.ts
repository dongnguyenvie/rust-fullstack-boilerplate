import { useQueryClient } from '@tanstack/react-query';
import { attempt, ok, usePending, type Result } from '@/core/api';
import { getMeQueryKey, updateLocation as updateLocationRequest } from '@/core/api/__generated__/users/users';

/** PRO-8, DIS-76: the member's coarse position and time zone (onboarding, and Discover asking again). */
export function useUpdateLocation() {
  const queryClient = useQueryClient();
  const { pending, track } = usePending();
  const updateLocation = (input: { lat: number; lng: number; timeZone: string }): Promise<Result> =>
    track(async () => {
      const result = await attempt(() => updateLocationRequest(input));
      if (!result.ok) return result;
      queryClient.setQueryData(getMeQueryKey(), result.value);
      return ok();
    });
  return { updateLocation, pending };
}
