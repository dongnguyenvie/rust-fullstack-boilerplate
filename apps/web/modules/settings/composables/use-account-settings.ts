import { useMutation, useQuery } from 'villus';
import {
  AccountSettingsDocument,
  DeleteAccountDocument,
  RevokeSessionDocument,
  SignOutEverywhereDocument,
  UnlinkIdentityDocument,
  type AccountSettingsQuery,
} from '~/graphql';
import { operationFailure, type ActionResult, type ApiFailure } from '~/modules/graphql/graphql-errors';
import { signOut } from '~/modules/session/session';

/**
 * Account settings (ACC-20..22, ACC-35..38, ACC-60): email, sign-in methods,
 * sessions, sign out everywhere and delete. The last action's failure is kept
 * so the page can show it next to the control that failed.
 */
export function useAccountSettings() {
  const account = ref<AccountSettingsQuery | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);
  const failure = ref<ApiFailure | null>(null);

  const query = useQuery({ query: AccountSettingsDocument, fetchOnMount: false });
  const unlink = useMutation(UnlinkIdentityDocument);
  const revoke = useMutation(RevokeSessionDocument);
  const everywhere = useMutation(SignOutEverywhereDocument);
  const remove = useMutation(DeleteAccountDocument);

  async function load(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailure.value = operationFailure(error);
      return loadFailure.value;
    }
    account.value = data;
    return null;
  }

  async function run(exec: () => Promise<{ error: Parameters<typeof operationFailure>[0] | null }>): Promise<ApiFailure | null> {
    failure.value = null;
    const { error } = await exec();
    if (error) failure.value = operationFailure(error);
    return failure.value;
  }

  const unlinkIdentity = async (id: string) => (await run(() => unlink.execute({ input: { id } }))) ?? load();
  const revokeSession = async (id: string) => (await run(() => revoke.execute({ input: { id } }))) ?? load();

  /** ACC-38: every session ends, this one included, so the browser signs out too. */
  async function signOutEverywhere(): Promise<ApiFailure | null> {
    const failed = await run(() => everywhere.execute());
    if (!failed) await signOut();
    return failed;
  }

  /** ACC-60 / ACC-104: hands back the purge date; the sessions are gone, so the browser signs out. */
  async function deleteAccount(reason: string): Promise<ActionResult<string>> {
    failure.value = null;
    const trimmed = reason.trim();
    const { data, error } = await remove.execute({ input: trimmed ? { reason: trimmed } : {} });
    if (error || !data) {
      failure.value = operationFailure(error);
      return { data: null, failure: failure.value };
    }
    await signOut();
    return { data: data.deleteAccount.deletion.purgeAt, failure: null };
  }

  return {
    account,
    loadFailure,
    failure,
    loading: query.isFetching,
    deleting: remove.isFetching,
    load,
    unlinkIdentity,
    revokeSession,
    signOutEverywhere,
    deleteAccount,
  };
}

export type AccountSettingsState = ReturnType<typeof useAccountSettings>;
