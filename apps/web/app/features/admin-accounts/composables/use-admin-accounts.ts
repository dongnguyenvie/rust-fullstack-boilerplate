import {
  AdminAccountsDocument,
  AdminCreateAccountDocument,
  AdminDisableAccountDocument,
  AdminEnableAccountDocument,
  AdminResetTotpDocument,
  AdminSetAccountRoleDocument,
  type AdminAccountFieldsFragment,
  type RoleName,
} from '~/graphql';
import type { ActionResult, ApiFailure } from '~/core/graphql/graphql-errors';
import { adminRequest } from '../../admin/admin-client';
import { ref } from 'vue';

export type AdminAccountRow = AdminAccountFieldsFragment;

export interface AdminInvite {
  temporaryPassword: string;
  inviteEmailQueued: boolean;
}

/** Admin accounts (admin.md Admin accounts, `admin:write`). Every change replaces its row with the API's answer. */
export function useAdminAccounts() {
  const accounts = ref<AdminAccountRow[]>([]);
  const loading = ref(true);
  const failure = ref<ApiFailure | null>(null);
  /** Id of the row with a change in flight. */
  const pending = ref<string | null>(null);

  async function refresh() {
    const result = await adminRequest(AdminAccountsDocument, {});
    loading.value = false;
    failure.value = result.failure;
    if (!result.failure) accounts.value = result.data.adminAccounts.accounts;
  }

  function replace(account: AdminAccountRow) {
    accounts.value = accounts.value.map((row) => (row.id === account.id ? account : row));
  }

  async function change(
    adminId: string,
    run: () => Promise<ActionResult<AdminAccountRow>>,
  ): Promise<ApiFailure | null> {
    pending.value = adminId;
    const result = await run();
    pending.value = null;
    failure.value = result.failure;
    if (result.data) replace(result.data);
    return result.failure;
  }

  const setRole = (adminId: string, role: RoleName) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminSetAccountRoleDocument, { input: { adminId, role } });
      return result.failure ? result : { data: result.data.adminSetAccountRole.account, failure: null };
    });

  const disable = (adminId: string) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminDisableAccountDocument, { input: { adminId } });
      return result.failure ? result : { data: result.data.adminDisableAccount.account, failure: null };
    });

  const enable = (adminId: string) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminEnableAccountDocument, { input: { adminId } });
      return result.failure ? result : { data: result.data.adminEnableAccount.account, failure: null };
    });

  const resetTotp = (adminId: string) =>
    change(adminId, async () => {
      const result = await adminRequest(AdminResetTotpDocument, { input: { adminId } });
      return result.failure ? result : { data: result.data.adminResetTotp.account, failure: null };
    });

  /** Returns the one-time temporary password and whether the invite email was queued (ADM-21), or the failure. */
  async function invite(email: string, role: RoleName): Promise<ActionResult<AdminInvite>> {
    const result = await adminRequest(AdminCreateAccountDocument, { input: { email, role } });
    if (result.failure) return result;
    const { account, temporaryPassword, inviteEmailQueued } = result.data.adminCreateAccount;
    accounts.value = [...accounts.value, account];
    return { data: { temporaryPassword, inviteEmailQueued }, failure: null };
  }

  return { accounts, loading, failure, pending, refresh, setRole, disable, enable, resetTotp, invite };
}
