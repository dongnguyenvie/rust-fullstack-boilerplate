import { AdminUserDocument, type AdminUserQuery } from '~/graphql';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { adminRequest } from '../../admin/admin-client';
import { type MaybeRefOrGetter, ref, toValue, watch } from 'vue';

export type AdminUserDetail = AdminUserQuery['adminUser']['user'];

/** One member's detail (ADM-17, ADM-19). `reload` runs after every action so the page shows the new state. */
export function useAdminUser(id: MaybeRefOrGetter<string>) {
  const user = ref<AdminUserDetail | null>(null);
  const loading = ref(true);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    const result = await adminRequest(AdminUserDocument, { input: { id: toValue(id) } });
    loading.value = false;
    failure.value = result.failure;
    if (!result.failure) user.value = result.data.adminUser.user;
  }

  watch(
    () => toValue(id),
    () => {
      loading.value = true;
      user.value = null;
      void refresh();
    },
    { immediate: true },
  );

  return { user, loading, failure, refresh };
}
