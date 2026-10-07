import {
  AdminAccountsDocument,
  AdminCreateAccountDocument,
  AdminDisableAccountDocument,
  AdminEnableAccountDocument,
  AdminResetTotpDocument,
  AdminSetAccountRoleDocument,
  type AdminAccountFieldsFragment,
  type RoleName,
} from '~/graphql/graphql';
import { adminRequest, type AdminOperationError } from '../admin-client';

export type AdminAccountRow = AdminAccountFieldsFragment;

export interface AdminInviteResult {
  temporaryPassword: string | null;
  inviteEmailQueued: boolean;
  error: AdminOperationError | null;
}

/** Admin accounts (admin.md Admin accounts, `admin:write`). Every change replaces its row with the API's answer. */
export function useAdminAccounts() {
  const accounts = ref<AdminAccountRow[]>([]);
  const loading = ref(true);
  const error = ref<AdminOperationError | null>(null);
  /** Id of the row with a change in flight. */
  const pending = ref<string | null>(null);

  async function load() {
    const result = await adminRequest(AdminAccountsDocument, {});
    loading.value = false;
    error.value = result.error;
    if (!result.error) accounts.value = result.data.adminAccounts.accounts;
  }

  function replace(account: AdminAccountRow) {
    accounts.value = accounts.value.map((row) => (row.id === account.id ? account : row));
  }

  async function change(adminId: string, run: () => Promise<{ data: AdminAccountRow | null; error: AdminOperationError | null }>) {
    pending.value = adminId;
    const { data, error: failure } = await run();
    pending.value = null;
    error.value = failure;
    if (data) replace(data);
    return !failure;
  }

  const setRole = (adminId: string, role: RoleName) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminSetAccountRoleDocument, { input: { adminId, role } });
      return { data: result.error ? null : result.data.adminSetAccountRole.account, error: result.error };
    });

  const disable = (adminId: string) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminDisableAccountDocument, { input: { adminId } });
      return { data: result.error ? null : result.data.adminDisableAccount.account, error: result.error };
    });

  const enable = (adminId: string) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminEnableAccountDocument, { input: { adminId } });
      return { data: result.error ? null : result.data.adminEnableAccount.account, error: result.error };
    });

  const resetTotp = (adminId: string) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminResetTotpDocument, { input: { adminId } });
      return { data: result.error ? null : result.data.adminResetTotp.account, error: result.error };
    });

  /** Returns the one-time temporary password and whether the invite email was queued (ADM-21), or the error. */
  async function invite(email: string, role: RoleName): Promise<AdminInviteResult> {
    const result = await adminRequest(AdminCreateAccountDocument, { input: { email, role } });
    if (result.error) return { temporaryPassword: null, inviteEmailQueued: false, error: result.error };
    const { account, temporaryPassword, inviteEmailQueued } = result.data.adminCreateAccount;
    accounts.value = [...accounts.value, account];
    return { temporaryPassword, inviteEmailQueued, error: null };
  }

  return { accounts, loading, error, pending, load, setRole, disable, enable, resetTotp, invite };
}
