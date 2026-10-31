import { useCallback, useEffect, useState } from 'react';
import { attempt, ok, usePending, type Result } from '@/core/api';
import { clearPassport, myPassport, setPassportLocation } from '@/core/api/__generated__/users/users';
import type { PassportStatus } from '../types';

/**
 * Passport state (DIS-111, DIS-112): `myPassport`, `setPassportLocation` and
 * `clearPassport`. `reload` runs on mount and when the Discover tab regains focus.
 */
export function usePassport() {
  const [passport, setPassport] = useState<PassportStatus | null>(null);
  const { pending, track } = usePending();

  const reload = useCallback(async () => {
    const result = await attempt(myPassport);
    if (result.ok) setPassport(result.value.passport);
    return result.ok ? result.value.passport : null;
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Sets (`placeId`) or clears (`null`) the passport; fails with the API error when refused. */
  const save = useCallback(
    (placeId: string | null): Promise<Result> =>
      track(async () => {
        const result = await attempt(() => (placeId ? setPassportLocation({ placeId }) : clearPassport()));
        if (!result.ok) return result;
        setPassport(result.value.passport);
        return ok();
      }),
    [track],
  );

  return { passport, pending, save, reload };
}
