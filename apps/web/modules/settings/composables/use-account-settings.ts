import { useMutation, useQuery } from 'villus';
import {
  AccountSettingsDocument,
  DeleteAccountDocument,
  RevokeSessionDocument,
  SignOutEverywhereDocument,
  UnlinkIdentityDocument,
  type AccountSettingsQuery,
} from '~/graphql/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';
import { signOut } from '~/modules/session/session';

/**
 * Account settings (ACC-20..22, ACC-35..38, ACC-60): email, sign-in methods,
 * sessions, sign out everywhere and delete. Each action keeps its own error
 * code so the page can show it next to the control that failed.
 */
export function useAccountSettings() {
  const account = ref<AccountSettingsQuery | null>(null);
  const loadFailed = ref(false);
  const errorCode = ref<string | null>(null);

  const query = useQuery({ query: AccountSettingsDocument, fetchOnMount: false });
  const unlink = useMutation(UnlinkIdentityDocument);
  const revoke = useMutation(RevokeSessionDocument);
  const everywhere = useMutation(SignOutEverywhereDocument);
  const remove = useMutation(DeleteAccountDocument);

  async function load(): Promise<boolean> {
    loadFailed.value = false;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = true;
      return false;
    }
    account.value = data;
    return true;
  }

  async function run(exec: () => Promise<{ error: Parameters<typeof operationFailure>[0] | null }>): Promise<boolean> {
    errorCode.value = null;
    const { error } = await exec();
    if (error) {
      errorCode.value = operationFailure(error).code;
      return false;
    }
    return true;
  }

  const unlinkIdentity = async (id: string) => (await run(() => unlink.execute({ input: { id } }))) && load();
  const revokeSession = async (id: string) => (await run(() => revoke.execute({ input: { id } }))) && load();

  /** ACC-38: every session ends, this one included, so the browser signs out too. */
  async function signOutEverywhere(): Promise<boolean> {
    if (!(await run(() => everywhere.execute()))) return false;
    await signOut();
    return true;
  }

  /** ACC-60 / ACC-104: returns the purge date; the sessions are gone, so the browser signs out. */
  async function deleteAccount(reason: string): Promise<string | null> {
    errorCode.value = null;
    const trimmed = reason.trim();
    const { data, error } = await remove.execute({ input: trimmed ? { reason: trimmed } : null });
    if (error || !data) {
      errorCode.value = error ? operationFailure(error).code : 'UNKNOWN';
      return null;
    }
    await signOut();
    return data.deleteAccount.purgeAt;
  }

  return {
    account,
    loadFailed,
    errorCode,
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
