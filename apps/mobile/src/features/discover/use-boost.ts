import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { readAuthError, type AuthError } from '@/features/auth';
import type { BoostStatusFieldsFragment } from '@/graphql/graphql';
import { ActivateBoostMutation, DismissBoostSummaryMutation, MyBoostQuery } from './discover.graphql';

export type BoostStatus = BoostStatusFieldsFragment;

/**
 * Boost state for the Discover header (DIS-105, DIS-106): `myBoost`, `activateBoost`
 * and `dismissBoostSummary`. `refresh` runs on mount, on focus and when the countdown ends.
 */
export function useBoost() {
  const client = useClient();
  const [boost, setBoost] = useState<BoostStatus | null>(null);
  const [activating, setActivating] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await client.query(MyBoostQuery, {}, { requestPolicy: 'network-only' }).toPromise();
    if (data) setBoost(data.myBoost);
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Starts a Boost; resolves with the API error when refused. */
  const activate = useCallback(async (): Promise<AuthError | null> => {
    setActivating(true);
    try {
      const { data, error } = await client.mutation(ActivateBoostMutation, {}).toPromise();
      if (data) setBoost(data.activateBoost);
      if (error) {
        void refresh();
        return readAuthError(error);
      }
      return null;
    } finally {
      setActivating(false);
    }
  }, [client, refresh]);

  const dismissSummary = useCallback(async () => {
    const id = boost?.summary?.id;
    if (!id) return;
    setBoost((b) => (b ? { ...b, summary: null } : b));
    const { data } = await client.mutation(DismissBoostSummaryMutation, { id }).toPromise();
    if (data) setBoost(data.dismissBoostSummary);
  }, [client, boost?.summary?.id]);

  return { boost, activating, activate, dismissSummary, refresh };
}
