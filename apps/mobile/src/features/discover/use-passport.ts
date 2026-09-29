import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { readAuthError, type AuthError } from '@/features/auth';
import type { PassportStatusFieldsFragment, PlaceFieldsFragment } from '@/graphql/graphql';
import { ClearPassportMutation, MyPassportQuery, SearchPlacesQuery, SetPassportLocationMutation } from './passport.graphql';

export type PassportStatus = PassportStatusFieldsFragment;
export type Place = PlaceFieldsFragment;

/** DIS-110: shorter queries are not sent; matches the API's minimum. */
const QUERY_MIN = 2;
const SEARCH_DEBOUNCE_MS = 250;
const SEARCH_FIRST = 15;

/**
 * Passport state (DIS-111, DIS-112): `myPassport`, `setPassportLocation` and
 * `clearPassport`. `refresh` runs on mount and when the Discover tab regains focus.
 */
export function usePassport() {
  const client = useClient();
  const [passport, setPassport] = useState<PassportStatus | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await client.query(MyPassportQuery, {}, { requestPolicy: 'network-only' }).toPromise();
    if (data) setPassport(data.myPassport);
    return data?.myPassport ?? null;
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Sets (`placeId`) or clears (`null`) the passport; resolves with the API error when refused. */
  const save = useCallback(
    async (placeId: string | null): Promise<AuthError | null> => {
      setSaving(true);
      try {
        const result = placeId
          ? await client.mutation(SetPassportLocationMutation, { input: { placeId } }).toPromise()
          : await client.mutation(ClearPassportMutation, {}).toPromise();
        const next = result.data && ('setPassportLocation' in result.data ? result.data.setPassportLocation : result.data.clearPassport);
        if (next) setPassport(next);
        return result.error ? readAuthError(result.error) : null;
      } finally {
        setSaving(false);
      }
    },
    [client],
  );

  return { passport, saving, save, refresh };
}

/** DIS-110: debounced city search; empty while the query is too short. */
export function usePlaceSearch(query: string) {
  const client = useClient();
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < QUERY_MIN) {
      setPlaces([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      const { data } = await client.query(SearchPlacesQuery, { query: q, first: SEARCH_FIRST }, { requestPolicy: 'network-only' }).toPromise();
      if (cancelled) return;
      setPlaces(data?.searchPlaces ?? []);
      setSearching(false);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [client, query]);

  return { places, searching };
}
