import { AdminUserDocument, type AdminUserQuery } from '~/graphql/graphql';
import { adminRequest, type AdminOperationError } from '../admin-client';

export type AdminUserDetail = AdminUserQuery['adminUser']['user'];

/** One member's detail (ADM-17, ADM-19). `reload` runs after every action so the page shows the new state. */
export function useAdminUser(id: MaybeRefOrGetter<string>) {
  const user = ref<AdminUserDetail | null>(null);
  const loading = ref(true);
  const error = ref<AdminOperationError | null>(null);

  async function reload() {
    const result = await adminRequest(AdminUserDocument, { input: { id: toValue(id) } });
    loading.value = false;
    error.value = result.error;
    if (!result.error) user.value = result.data.adminUser.user;
  }

  watch(() => toValue(id), () => {
    loading.value = true;
    user.value = null;
    void reload();
  }, { immediate: true });

  return { user, loading, error, reload };
}
