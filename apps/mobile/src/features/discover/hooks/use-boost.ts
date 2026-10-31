import { useCallback, useEffect, useState } from 'react';
import { attempt, ok, usePending, type Result } from '@/core/api';
import { activateBoost, dismissBoostSummary, myBoost } from '@/core/api/__generated__/discovery/discovery';
import type { BoostStatus } from '../types';

/**
 * Boost state for the Discover header (DIS-105, DIS-106): `myBoost`, `activateBoost`
 * and `dismissBoostSummary`. `reload` runs on mount, on focus and when the countdown ends.
 */
export function useBoost() {
  const [boost, setBoost] = useState<BoostStatus | null>(null);
  const { pending, track } = usePending();

  const reload = useCallback(async () => {
    const result = await attempt(myBoost);
    if (result.ok) setBoost(result.value.boost);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Starts a Boost; fails with the API error when refused. */
  const activate = useCallback(
    (): Promise<Result> =>
      track(async () => {
        const result = await attempt(activateBoost);
        if (result.ok) {
          setBoost(result.value.boost);
          return ok();
        }
        void reload();
        return result;
      }),
    [reload, track],
  );

  const dismissSummary = useCallback(async () => {
    const id = boost?.summary?.id;
    if (!id) return;
    setBoost((b) => (b ? { ...b, summary: null } : b));
    const result = await attempt(() => dismissBoostSummary({ id }));
    if (result.ok) setBoost(result.value.boost);
  }, [boost?.summary?.id]);

  return { boost, pending, activate, dismissSummary, reload };
}
