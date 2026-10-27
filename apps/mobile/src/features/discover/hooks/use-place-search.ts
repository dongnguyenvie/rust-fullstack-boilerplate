import { useEffect, useState } from 'react';
import { useClient } from 'urql';
import { SearchPlacesDocument } from '@/graphql';
import type { Place } from '../types';

/** DIS-110: shorter queries are not sent; matches the API's minimum. */
const QUERY_MIN = 2;
const SEARCH_DEBOUNCE_MS = 250;
const SEARCH_FIRST = 15;

/** DIS-110: debounced city search; empty while the query is too short. */
export function usePlaceSearch(query: string) {
  const client = useClient();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < QUERY_MIN) {
      setPlaces([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const { data } = await client
        .query(
          SearchPlacesDocument,
          { input: { query: q, first: SEARCH_FIRST } },
          { requestPolicy: 'network-only' },
        )
        .toPromise();
      if (cancelled) return;
      setPlaces(data?.searchPlaces.places ?? []);
      setLoading(false);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [client, query]);

  return { places, loading };
}
