import { useCallback } from 'react';
import { useClient } from 'urql';
import { SetVideoCallsDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { putVideoCalls } from '../calls-store';
import type { VideoCalls } from '../types';

/** CHA-100: my switch, shown at once and put back when the API refuses. */
export function useSetVideoCalls() {
  const client = useClient();
  const { pending, track } = usePending();
  const setVideoCalls = useCallback(
    (conversationId: string, current: VideoCalls, enabled: boolean): Promise<Result> =>
      track(async () => {
        putVideoCalls(conversationId, { ...current, mine: enabled, unlocked: enabled && current.theirs });
        const { data, error } = await client
          .mutation(SetVideoCallsDocument, { input: { conversationId, enabled } })
          .toPromise();
        if (data) {
          putVideoCalls(conversationId, data.setVideoCalls.videoCalls);
          return ok();
        }
        putVideoCalls(conversationId, current);
        return fail(readApiError(error));
      }),
    [client, track],
  );
  return { setVideoCalls, pending };
}
