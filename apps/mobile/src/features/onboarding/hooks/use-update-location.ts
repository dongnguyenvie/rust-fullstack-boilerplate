import { useClient } from 'urql';
import { UpdateLocationDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';

/** PRO-8, DIS-76: the member's coarse position and time zone (onboarding, and Discover asking again). */
export function useUpdateLocation() {
  const client = useClient();
  const { pending, track } = usePending();
  const updateLocation = (input: { lat: number; lng: number; timeZone: string }): Promise<Result> =>
    track(async () => {
      const { data, error } = await client.mutation(UpdateLocationDocument, { input }).toPromise();
      return data ? ok() : fail(readApiError(error));
    });
  return { updateLocation, pending };
}
