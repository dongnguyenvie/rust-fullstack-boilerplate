import {
  clearPassport,
  myPassport,
  searchPlaces as findPlaces,
  setPassportLocation,
} from '~/core/api/__generated__/member/users/users';
import type { PassportStatus, Place } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { computed, onMounted, ref } from 'vue';

const SEARCH_FIRST = 15;

/** DIS-117: my passport (current city and recents), the city search, and moving or clearing it. */
export function usePassport() {
  const latest = ref<PassportStatus | null>(null);
  const saving = ref(false);
  const passport = computed(() => latest.value);

  onMounted(async () => {
    try {
      latest.value = (await myPassport()).passport;
    } catch {
      // The chip shows "My location" until the next open.
    }
  });

  /** Cities matching `q`; a failed search shows no rows, the next keystroke searches again. */
  async function searchPlaces(q: string): Promise<Place[]> {
    try {
      return (await findPlaces({ query: q, first: SEARCH_FIRST })).places ?? [];
    } catch {
      // No suggestions: the picker shows its empty state.
      return [];
    }
  }

  /** Moves the passport to `placeId`, or back home with `null`. */
  async function apply(placeId: string | null): Promise<ApiFailure | null> {
    saving.value = true;
    try {
      const output = placeId ? await setPassportLocation({ placeId }) : await clearPassport();
      latest.value = output.passport ?? latest.value;
      return null;
    } catch (error) {
      return errorFailure(error);
    } finally {
      saving.value = false;
    }
  }

  return { passport, saving, searchPlaces, apply };
}
