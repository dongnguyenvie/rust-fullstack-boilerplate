import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import { readAuthError, type AuthError } from '@/features/auth';
import type { ReportContext, ReportReason } from '@/graphql/graphql';
import { memberBlocked, type BlockedMember } from './blocked';
import { BlockUserMutation, ReportUserMutation } from './safety.graphql';

/** The member a block or report is about, and where it was started from. */
export type SafetyTarget = BlockedMember & { name: string; context: ReportContext };

/** SAF-1..7: block, then the member leaves every list. NOT_FOUND means they are gone anyway. */
export function useBlockUser() {
  const client = useClient();
  const [fetching, setFetching] = useState(false);
  const block = useCallback(
    async (target: SafetyTarget): Promise<AuthError | null> => {
      setFetching(true);
      const { data, error } = await client.mutation(BlockUserMutation, { userId: target.userId }).toPromise();
      setFetching(false);
      const err = data?.blockUser ? null : error ? readAuthError(error) : { code: 'UNKNOWN' };
      if (err && err.code !== 'NOT_FOUND') return err;
      memberBlocked(target);
      return null;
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
    async (target: SafetyTarget, reason: ReportReason, details: string): Promise<AuthError | null> => {
      setFetching(true);
      const note = details.trim();
      const { data, error } = await client
        .mutation(ReportUserMutation, {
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
      if (data?.reportUser) return null;
      return error ? readAuthError(error) : { code: 'UNKNOWN' };
    },
    [client],
  );
  return { report, fetching };
}
