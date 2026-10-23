import {
  AdminResolveReportDocument,
  ReportDecision,
  type DismissReason,
  type SanctionInput,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';

/** Closing a report (MOD-15, MOD-31, ADM-28): dismiss it, or sanction the member, which closes every open report on them. */
export function useResolveReport() {
  async function dismiss(
    reportId: string,
    dismissReason: DismissReason,
    note: string,
  ): Promise<ApiFailure | null> {
    const result = await adminRequest(AdminResolveReportDocument, {
      input: { reportId, decision: ReportDecision.DISMISS, dismissReason, note },
    });
    return result.failure;
  }

  async function takeAction(
    reportId: string,
    action: SanctionInput,
    note: string,
  ): Promise<ApiFailure | null> {
    const result = await adminRequest(AdminResolveReportDocument, {
      input: { reportId, decision: ReportDecision.ACTION, action, note },
    });
    return result.failure;
  }

  return { dismiss, takeAction };
}
