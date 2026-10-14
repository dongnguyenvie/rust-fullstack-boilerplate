import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
  MarketingEmailConsentDocument,
  NotificationPreferencesDocument,
  SetMarketingEmailOptInDocument,
  UpdateNotificationPreferencesDocument,
} from '@/graphql';
import { useClient, useQuery } from 'urql';
import { MemberConsentSource } from '@repo/core';
import { readPushPermission, registerPush, requestPushPermission, type PushPermission } from './push';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { reportError } from '@/lib/observability';

export type PreferenceKey = 'newMatch' | 'newMessage' | 'superLike' | 'accountUpdates';
type Preferences = Record<PreferenceKey, boolean>;

/** NTF-13: per-type toggles, stored on the member; all on until changed. */
export function useNotificationPreferences() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({ query: NotificationPreferencesDocument, requestPolicy: 'cache-and-network' });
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
    const result = await client.mutation(UpdateNotificationPreferencesDocument, { input: { [key]: value } }).toPromise();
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
    loadError: !data && error ? readApiError(error) : null,
    toggle,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}

/** MKT-4: the marketing email consent, off until the member turns it on. */
export function useMarketingEmailOptIn() {
  const client = useClient();
  const [{ data }] = useQuery({ query: MarketingEmailConsentDocument, requestPolicy: 'cache-and-network' });
  const [local, setLocal] = useState<boolean | null>(null);
  const optIn = local ?? data?.marketingEmailConsent.consent.optIn ?? false;

  async function toggle(value: boolean, source: MemberConsentSource = MemberConsentSource.SETTINGS): Promise<Result> {
    setLocal(value);
    const result = await client.mutation(SetMarketingEmailOptInDocument, { input: { optIn: value, source } }).toPromise();
    setLocal(null);
    return result.error ? fail(readApiError(result.error)) : ok();
  }

  return { optIn, ready: !!data, toggle };
}

/** The OS permission, re-read when the app returns from the OS settings. */
export function usePushPermission() {
  const client = useClient();
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const refresh = useCallback(() => readPushPermission().then(setPermission, () => setPermission(null)), []);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void refresh());
    return () => sub.remove();
  }, [refresh]);

  const request = useCallback(async () => {
    const next = await requestPushPermission();
    setPermission(next);
    if (next === 'granted') await registerPush(client).catch((e) => reportError(e, 'notifications.register'));
  }, [client]);

  return { permission, request };
}
