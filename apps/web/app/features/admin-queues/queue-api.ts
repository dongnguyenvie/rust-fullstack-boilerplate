import {
  AdminModerationQueueCountsDocument,
  AdminReportQueueDocument,
  type AdminModerationQueueCountsQuery,
  type ReportReason,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';

/** MOD-31: page size of the report queue. */
const PAGE_SIZE = 25;

export type QueueCounts = AdminModerationQueueCountsQuery['adminModerationQueueCounts']['counts'];

/** The queue in the API's order (MOD-31), counts per status (MOD-92). */
export async function fetchQueueCounts(): Promise<QueueCounts | null> {
  const result = await adminRequest(AdminModerationQueueCountsDocument);
  return result.failure ? null : result.data.adminModerationQueueCounts.counts;
}

/**
 * "Next" from a report (ADM-28): the first open report in queue order, other
 * than the one just handled and not held by another moderator.
 */
export async function nextOpenReportId(
  currentId: string,
  reason: ReportReason | null,
  myAdminId: string | null,
): Promise<string | null> {
  const result = await adminRequest(AdminReportQueueDocument, {
    input: { status: null, reason, first: PAGE_SIZE, after: null },
  });
  if (result.failure) return null;
  const next = result.data.adminReportQueue.data.find(
    (row) => row.id !== currentId && (!row.claim || row.claim.moderatorId === myAdminId),
  );
  return next?.id ?? null;
}
