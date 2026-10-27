import { useState } from 'react';
import { NotificationPreferencesDocument, UpdateNotificationPreferencesDocument } from '@/graphql';
import { useClient, useQuery } from 'urql';
import { fail, ok, readApiError, type Result } from '@/core/graphql';
import type { PreferenceKey, Preferences } from '../types';

/** NTF-13: per-type toggles, stored on the member; all on until changed. */
export function useNotificationPreferences() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: NotificationPreferencesDocument,
    requestPolicy: 'cache-and-network',
  });
  const [local, setLocal] = useState<Partial<Preferences>>({});
  const server = data?.notificationPreferences.preferences;
  const preferences: Preferences = {
    newMatch: local.newMatch ?? server?.newMatch ?? true,
    newMessage: local.newMessage ?? server?.newMessage ?? true,
    superLike: local.superLike ?? server?.superLike ?? true,
    accountUpdates: local.accountUpdates ?? server?.accountUpdates ?? true,
  };

  // Optimistic: the switch moves at once and goes back if the API refuses.
  async function toggle(key: PreferenceKey, value: boolean): Promise<Result> {
    setLocal((prev) => ({ ...prev, [key]: value }));
    const result = await client
      .mutation(UpdateNotificationPreferencesDocument, { input: { [key]: value } })
      .toPromise();
    setLocal((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    return result.error ? fail(readApiError(result.error)) : ok();
  }

  return {
    preferences,
    loading: fetching && !data,
    error: !data && error ? readApiError(error) : null,
    toggle,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
