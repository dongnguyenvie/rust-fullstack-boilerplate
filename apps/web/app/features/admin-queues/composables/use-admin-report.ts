import { AdminReportDocument, type AdminReportQuery } from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { type MaybeRefOrGetter, ref, toValue, watch } from 'vue';

export type AdminReportDetail = AdminReportQuery['adminReport']['report'];

/** One report with its evidence (MOD-14). Opening it is logged as `evidence_viewed` by the API (MOD-27). */
export function useAdminReport(id: MaybeRefOrGetter<string>) {
  const report = ref<AdminReportDetail | null>(null);
  const loading = ref(true);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    const requested = toValue(id);
    const result = await adminRequest(AdminReportDocument, { input: { id: requested } });
    if (requested !== toValue(id)) return;
    loading.value = false;
    failure.value = result.failure;
    if (!result.failure) report.value = result.data.adminReport.report;
  }

  watch(
    () => toValue(id),
    () => {
      loading.value = true;
      report.value = null;
      void refresh();
    },
    { immediate: true },
  );

  return { report, loading, failure, refresh };
}
