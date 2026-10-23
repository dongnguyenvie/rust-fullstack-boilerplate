import { useMutation } from 'villus';
import { UpdateLocationDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { deviceTimeZone } from '~/features/onboarding/onboarding-steps';

/** DIS-24: stores the location the browser supplied, as in onboarding (PRO-8). */
export function useUpdateLocation() {
  const mutation = useMutation(UpdateLocationDocument);

  async function updateLocation(coords: { latitude: number; longitude: number }): Promise<ApiFailure | null> {
    const { error } = await mutation.execute({
      input: { lat: coords.latitude, lng: coords.longitude, timeZone: deviceTimeZone() },
    });
    return error ? operationFailure(error) : null;
  }

  return { updateLocation };
}
