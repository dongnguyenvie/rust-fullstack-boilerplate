import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { ClearPassportDocument, MyPassportDocument, SetPassportLocationDocument } from '@/graphql';
import type { PassportStatus } from '../types';

/**
 * Passport state (DIS-111, DIS-112): `myPassport`, `setPassportLocation` and
 * `clearPassport`. `reload` runs on mount and when the Discover tab regains focus.
 */
export function usePassport() {
  const client = useClient();
  const [passport, setPassport] = useState<PassportStatus | null>(null);
  const { pending, track } = usePending();

  const reload = useCallback(async () => {
    const { data } = await client
      .query(MyPassportDocument, {}, { requestPolicy: 'network-only' })
      .toPromise();
    if (data) setPassport(data.myPassport.passport);
    return data?.myPassport.passport ?? null;
  }, [client]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Sets (`placeId`) or clears (`null`) the passport; fails with the API error when refused. */
  const save = useCallback(
    (placeId: string | null): Promise<Result> =>
      track(async () => {
        const result = placeId
          ? await client.mutation(SetPassportLocationDocument, { input: { placeId } }).toPromise()
          : await client.mutation(ClearPassportDocument, {}).toPromise();
        const next =
          result.data &&
          ('setPassportLocation' in result.data
            ? result.data.setPassportLocation.passport
            : result.data.clearPassport.passport);
        if (next) setPassport(next);
        return result.error ? fail(readApiError(result.error)) : ok();
      }),
    [client, track],
  );

  return { passport, pending, save, reload };
}
