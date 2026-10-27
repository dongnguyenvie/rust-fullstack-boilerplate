import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { ActivateBoostDocument, DismissBoostSummaryDocument, MyBoostDocument } from '@/graphql';
import type { BoostStatus } from '../types';

/**
 * Boost state for the Discover header (DIS-105, DIS-106): `myBoost`, `activateBoost`
 * and `dismissBoostSummary`. `reload` runs on mount, on focus and when the countdown ends.
 */
export function useBoost() {
  const client = useClient();
  const [boost, setBoost] = useState<BoostStatus | null>(null);
  const { pending, track } = usePending();

  const reload = useCallback(async () => {
    const { data } = await client.query(MyBoostDocument, {}, { requestPolicy: 'network-only' }).toPromise();
    if (data) setBoost(data.myBoost.boost);
  }, [client]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Starts a Boost; fails with the API error when refused. */
  const activate = useCallback(
    (): Promise<Result> =>
      track(async () => {
        const { data, error } = await client.mutation(ActivateBoostDocument, {}).toPromise();
        if (data) setBoost(data.activateBoost.boost);
        if (error) {
          void reload();
          return fail(readApiError(error));
        }
        return ok();
      }),
    [client, reload, track],
  );

  const dismissSummary = useCallback(async () => {
    const id = boost?.summary?.id;
    if (!id) return;
    setBoost((b) => (b ? { ...b, summary: null } : b));
    const { data } = await client.mutation(DismissBoostSummaryDocument, { input: { id } }).toPromise();
    if (data) setBoost(data.dismissBoostSummary.boost);
  }, [client, boost?.summary?.id]);

  return { boost, pending, activate, dismissSummary, reload };
}
