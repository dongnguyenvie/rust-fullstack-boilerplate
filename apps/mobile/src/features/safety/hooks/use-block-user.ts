import { useCallback } from 'react';
import { useClient } from 'urql';
import { BlockUserDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { memberBlocked } from '../blocked';
import type { SafetyTarget } from '../types';

/** SAF-1..7: block, then the member leaves every list. NOT_FOUND means they are gone anyway. */
export function useBlockUser() {
  const client = useClient();
  const { pending, track } = usePending();
  const block = useCallback(
    (target: SafetyTarget): Promise<Result> =>
      track(async () => {
        const { data, error } = await client
          .mutation(BlockUserDocument, { input: { userId: target.userId } })
          .toPromise();
        const err = data?.blockUser.ok ? null : readApiError(error);
        if (err && err.code !== 'NOT_FOUND') return fail(err);
        memberBlocked(target);
        return ok();
      }),
    [client, track],
  );
  return { block, pending };
}
