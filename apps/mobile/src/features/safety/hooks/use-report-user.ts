import { useCallback } from 'react';
import { useClient } from 'urql';
import type { ReportReason } from '@repo/core';
import { ReportUserDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import type { SafetyTarget } from '../types';

/**
 * SAF-9..17: the report also blocks. The caller runs `memberBlocked` when the
 * confirmation closes, so the screen underneath does not leave while it shows.
 */
export function useReportUser() {
  const client = useClient();
  const { pending, track } = usePending();
  const report = useCallback(
    (target: SafetyTarget, reason: ReportReason, details: string): Promise<Result> =>
      track(async () => {
        const note = details.trim();
        const { data, error } = await client
          .mutation(ReportUserDocument, {
            input: {
              userId: target.userId,
              reason,
              details: note || null,
              context: target.context,
              conversationId: target.conversationId ?? null,
            },
          })
          .toPromise();
        return data?.reportUser.ok ? ok() : fail(readApiError(error));
      }),
    [client, track],
  );
  return { report, pending };
}
