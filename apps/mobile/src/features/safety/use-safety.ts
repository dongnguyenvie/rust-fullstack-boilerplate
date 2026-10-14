import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import { type ReportContext, type ReportReason } from '@repo/core';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { BlockUserDocument, ReportUserDocument } from '@/graphql';
import { memberBlocked, type BlockedMember } from './blocked';

/** The member a block or report is about, and where it was started from. */
export type SafetyTarget = BlockedMember & { name: string; context: ReportContext };

/** SAF-1..7: block, then the member leaves every list. NOT_FOUND means they are gone anyway. */
export function useBlockUser() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);
  const block = useCallback(
    async (target: SafetyTarget): Promise<Result> => {
      setFetching(true);
      const { data, error } = await client.mutation(BlockUserDocument, { input: { userId: target.userId } }).toPromise();
      setFetching(false);
      const err = data?.blockUser.ok ? null : readApiError(error);
      if (err && err.code !== 'NOT_FOUND') return fail(err);
      memberBlocked(target);
      return ok();
    },
    [client],
  );
  return { block, fetching };
}

/**
 * SAF-9..17: the report also blocks. The caller runs `memberBlocked` when the
 * confirmation closes, so the screen underneath does not leave while it shows.
 */
export function useReportUser() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);
  const report = useCallback(
    async (target: SafetyTarget, reason: ReportReason, details: string): Promise<Result> => {
      setFetching(true);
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
      setFetching(false);
      return data?.reportUser.ok ? ok() : fail(readApiError(error));
    },
    [client],
  );
  return { report, fetching };
}
