import { updateLocation as sendLocation } from '~/core/api/__generated__/member/users/users';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { deviceTimeZone } from '~/features/onboarding';

/** DIS-24: stores the location the browser supplied, as in onboarding (PRO-8). */
export function useUpdateLocation() {
  async function updateLocation(coords: { latitude: number; longitude: number }): Promise<ApiFailure | null> {
    try {
      await sendLocation({ lat: coords.latitude, lng: coords.longitude, timeZone: deviceTimeZone() });
      return null;
    } catch (error) {
      return errorFailure(error);
    }
  }

  return { updateLocation };
}
