import { AuthProvider, type Locale } from '@repo/core';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useClient, useQuery, type Client, type CombinedError } from 'urql';
import { fail, ok, readApiError, type ApiError, type Result } from '@/lib/graphql';
import { getAppleCredential } from '@/features/auth/apple';
import { getFacebookCredential } from '@/features/auth/facebook';
import { getGoogleIdToken } from '@/features/auth/google';
import { useMe } from '@/features/onboarding';
import { setLocale } from '@/features/i18n';
import { sessionStore } from '@/features/session';
import { reportError, resetAnalytics } from '@/lib/observability';
import {
  ConfirmEmailChangeDocument,
  ConfirmPhoneChangeDocument,
  DeleteAccountDocument,
  DownloadDataExportDocument,
  LinkAppleIdentityDocument,
  LinkFacebookIdentityDocument,
  LinkGoogleIdentityDocument,
  MeDocument,
  MyDataExportDocument,
  MyIdentitiesDocument,
  RequestDataExportDocument,
  RequestEmailChangeDocument,
  RequestPhoneChangeDocument,
  SignOutEverywhereDocument,
  UnlinkIdentityDocument,
  UpdateLocaleDocument,
} from '@/graphql';

const toError = (error: CombinedError | undefined) => readApiError<ApiError>(error);

/** After a change to a sign-in method: the email on `me` and the identity list. */
const reloadAccount = (client: Client) =>
  Promise.all([
    client.query(MeDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
    client.query(MyIdentitiesDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
  ]);

/** Account email and linked sign-in methods (ACC-20..23). */
export function useSettingsMe() {
  const { me, fetching: meFetching, error: meError, refetch: refetchMe } = useMe();
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyIdentitiesDocument, requestPolicy: 'cache-and-network' });
  const failed = error ?? meError;
  return {
    email: me?.email ?? null,
    identities: data?.myIdentities.identities ?? [],
    phone: data?.myIdentities.identities.find((i) => i.provider === AuthProvider.PHONE)?.phone ?? null,
    loading: (fetching && !data) || (meFetching && !me),
    error: data && me ? null : failed ? toError(failed) : null,
    reload: () => {
      refetchMe({ requestPolicy: 'network-only' });
      refetch({ requestPolicy: 'network-only' });
    },
  };
}

/** APP-3, APP-4: switch at once and keep it on the device, then store it on the member (`updateLocale`). */
export function useChangeLanguage() {
  const client = useClient();
  return async (locale: Locale) => {
    await setLocale(locale);
    // Best effort: the device choice already applies; the server copy only drives push and email language.
    await client.mutation(UpdateLocaleDocument, { input: { locale: locale === 'vi' ? 'VI' : 'EN' } }).toPromise().catch((e) => reportError(e, 'settings.locale'));
  };
}

/** ACC-47, ACC-101: OTP to the new address, then the code replaces (or adds) the email identity. */
export function useEmailChange() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);

  async function busy<T>(work: () => Promise<T>): Promise<T> {
    setFetching(true);
    try {
      return await work();
    } finally {
      setFetching(false);
    }
  }

  const request = (newEmail: string, locale: Locale): Promise<Result<{ resendAvailableAt: string }>> =>
    busy(async () => {
      const { data, error } = await client
        .mutation(RequestEmailChangeDocument, { input: { newEmail, locale: locale === 'vi' ? 'VI' : 'EN' } })
        .toPromise();
      return data ? ok({ resendAvailableAt: data.requestEmailChange.request.resendAvailableAt }) : fail(toError(error));
    });

  const confirm = (code: string): Promise<Result> =>
    busy(async () => {
      const { data, error } = await client.mutation(ConfirmEmailChangeDocument, { input: { code } }).toPromise();
      if (!data) return fail(toError(error));
      await reloadAccount(client);
      return ok();
    });

  return { request, confirm, fetching };
}

/** ACC-157, ACC-158: OTP to the new number, then the code adds (or replaces) the phone identity. */
export function usePhoneChange() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);

  async function busy<T>(work: () => Promise<T>): Promise<T> {
    setFetching(true);
    try {
      return await work();
    } finally {
      setFetching(false);
    }
  }

  const request = (newPhone: string, country: string, locale: Locale): Promise<Result<{ resendAvailableAt: string }>> =>
    busy(async () => {
      const { data, error } = await client
        .mutation(RequestPhoneChangeDocument, { input: { newPhone, country, locale: locale === 'vi' ? 'VI' : 'EN' } })
        .toPromise();
      return data ? ok({ resendAvailableAt: data.requestPhoneChange.request.resendAvailableAt }) : fail(toError(error));
    });

  const confirm = (code: string): Promise<Result> =>
    busy(async () => {
      const { data, error } = await client.mutation(ConfirmPhoneChangeDocument, { input: { code } }).toPromise();
      if (!data) return fail(toError(error));
      await reloadAccount(client);
      return ok();
    });

  return { request, confirm, fetching };
}

/** ACC-21, ACC-22, ACC-106: link Google / Apple / Facebook with the native sheet, unlink while another method remains. */
export function useIdentities() {
  const client = useClient();
  const [pending, setPending] = useState<string | null>(null);
  const reload = () => reloadAccount(client);

  async function run(key: string, work: () => Promise<Result | null>): Promise<Result | null> {
    setPending(key);
    try {
      const result = await work();
      if (result?.ok) await reload();
      return result;
    } catch {
      return fail({ code: 'SOCIAL_FAILED' });
    } finally {
      setPending(null);
    }
  }

  const linkGoogle = () =>
    run('GOOGLE', async () => {
      const idToken = await getGoogleIdToken();
      if (!idToken) return null;
      const { data, error } = await client.mutation(LinkGoogleIdentityDocument, { input: { idToken } }).toPromise();
      return data ? ok() : fail(toError(error));
    });

  const linkFacebook = () =>
    run('FACEBOOK', async () => {
      const credential = await getFacebookCredential();
      if (!credential) return null;
      const { data, error } = await client
        .mutation(LinkFacebookIdentityDocument, { input: { token: credential.token, kind: credential.kind, nonce: credential.nonce } })
        .toPromise();
      return data ? ok() : fail(toError(error));
    });

  const linkApple = () =>
    run('APPLE', async () => {
      const credential = await getAppleCredential();
      if (!credential) return null;
      const { data, error } = await client
        .mutation(LinkAppleIdentityDocument, {
          input: { identityToken: credential.idToken, rawNonce: credential.rawNonce, authorizationCode: credential.authorizationCode },
        })
        .toPromise();
      return data ? ok() : fail(toError(error));
    });

  const unlink = (id: string) =>
    run(id, async () => {
      const { data, error } = await client.mutation(UnlinkIdentityDocument, { input: { id } }).toPromise();
      return data?.unlinkIdentity ? ok() : fail(toError(error));
    });

  return { linkGoogle, linkApple, linkFacebook, unlink, pending };
}

/** ACC-38: revokes every session, this one included; local state is cleared even when offline. */
export function useSignOutEverywhere() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);
  async function signOutEverywhere(): Promise<Result> {
    setFetching(true);
    try {
      const { error } = await client.mutation(SignOutEverywhereDocument, {}).toPromise();
      // Without the network the other devices stay signed in, so keep this one too and say so.
      if (error?.networkError) return fail(toError(error));
      await sessionStore.clear();
      return ok();
    } finally {
      setFetching(false);
    }
  }
  return { signOutEverywhere, fetching };
}

/** ACC-60, ACC-104: optional reason, then the session is cleared and the root layout opens Welcome. */
export function useDeleteAccount() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);
  async function deleteAccount(reason: string): Promise<Result> {
    setFetching(true);
    try {
      const trimmed = reason.trim();
      const { data, error } = await client.mutation(DeleteAccountDocument, { input: trimmed ? { reason: trimmed } : {} }).toPromise();
      if (!data) return fail(toError(error));
      resetAnalytics();
      await sessionStore.clear();
      return ok();
    } finally {
      setFetching(false);
    }
  }
  return { deleteAccount, fetching };
}

/** While an export is being prepared the screen refetches this often, so it turns to Download without leaving. */
const EXPORT_POLL_MS = 3000;

/** ACC-140..145: the latest personal data export, a request (one per 24 hours) and the download of a ready file. */
export function useDataExport() {
  const client = useClient();
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyDataExportDocument, requestPolicy: 'cache-and-network' });
  const pending = data?.myDataExport.dataExport?.status === 'PENDING';

  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => refetch({ requestPolicy: 'network-only' }), EXPORT_POLL_MS);
    return () => clearInterval(timer);
  }, [pending, refetch]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<ApiError | null>(null);

  async function run(work: () => Promise<ApiError | null>) {
    setBusy(true);
    setActionError(null);
    try {
      const failure = await work();
      if (failure) setActionError(failure);
    } finally {
      setBusy(false);
    }
  }

  const request = () =>
    run(async () => {
      const result = await client.mutation(RequestDataExportDocument, {}).toPromise();
      if (!result.data) return toError(result.error);
      refetch({ requestPolicy: 'network-only' });
      return null;
    });

  /** ACC-143: a 5-minute storage URL, opened in the browser. */
  const download = (id: string) =>
    run(async () => {
      const result = await client.mutation(DownloadDataExportDocument, { input: { id } }).toPromise();
      if (!result.data) {
        refetch({ requestPolicy: 'network-only' });
        return toError(result.error);
      }
      await Linking.openURL(result.data.downloadDataExport.url);
      return null;
    });

  return {
    latest: data?.myDataExport.dataExport ?? null,
    loading: fetching && !data,
    loadError: data ? null : error ? toError(error) : null,
    actionError,
    busy,
    request,
    download,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
