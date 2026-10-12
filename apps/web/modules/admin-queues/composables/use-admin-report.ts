import { AdminReportDocument, type AdminReportQuery } from '~/graphql';
import { adminRequest, type AdminOperationError } from '~/modules/admin/admin-client';

export type AdminReportDetail = AdminReportQuery['adminReport']['report'];

/** One report with its evidence (MOD-14). Opening it is logged as `evidence_viewed` by the API (MOD-27). */
export function useAdminReport(id: MaybeRefOrGetter<string>) {
  const report = ref<AdminReportDetail | null>(null);
  const loading = ref(true);
  const error = ref<AdminOperationError | null>(null);

  async function reload() {
    const requested = toValue(id);
    const result = await adminRequest(AdminReportDocument, { input: { id: requested } });
    if (requested !== toValue(id)) return;
    loading.value = false;
    error.value = result.error;
    if (!result.error) report.value = result.data.adminReport.report;
  }

  watch(
    () => toValue(id),
    () => {
      loading.value = true;
      report.value = null;
      void reload();
    },
    { immediate: true },
  );

  return { report, loading, error, reload };
}
