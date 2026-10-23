import { useMutation, useQuery } from 'villus';
import {
  ClearPassportDocument,
  MyPassportDocument,
  SearchPlacesDocument,
  SetPassportLocationDocument,
  type PassportStatusFieldsFragment,
  type PlaceFieldsFragment,
} from '~/graphql';
import { useGraphQLClient } from '~/core/graphql/composables/use-graphql-client';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { computed, ref } from 'vue';

const SEARCH_FIRST = 15;

/** DIS-117: my passport (current city and recents), the city search, and moving or clearing it. */
export function usePassport() {
  const client = useGraphQLClient();
  const query = useQuery({ query: MyPassportDocument });
  const setMutation = useMutation(SetPassportLocationDocument);
  const clearMutation = useMutation(ClearPassportDocument);
  const latest = ref<PassportStatusFieldsFragment | null>(null);
  const passport = computed(() => latest.value ?? query.data.value?.myPassport.passport ?? null);
  const saving = computed(() => setMutation.isFetching.value || clearMutation.isFetching.value);

  /** Cities matching `q`; a failed search shows no rows, the next keystroke searches again. */
  async function searchPlaces(q: string): Promise<PlaceFieldsFragment[]> {
    const { data } = await client.executeQuery({
      query: SearchPlacesDocument,
      variables: { input: { query: q, first: SEARCH_FIRST } },
    });
    return data?.searchPlaces.places ?? [];
  }

  /** Moves the passport to `placeId`, or back home with `null`. */
  async function apply(placeId: string | null): Promise<ApiFailure | null> {
    if (placeId) {
      const { data, error } = await setMutation.execute({ input: { placeId } });
      if (error) return operationFailure(error);
      latest.value = data?.setPassportLocation.passport ?? latest.value;
    } else {
      const { data, error } = await clearMutation.execute({});
      if (error) return operationFailure(error);
      latest.value = data?.clearPassport.passport ?? latest.value;
    }
    return null;
  }

  return { passport, saving, searchPlaces, apply };
}
