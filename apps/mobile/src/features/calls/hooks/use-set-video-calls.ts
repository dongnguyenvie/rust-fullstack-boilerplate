import { useCallback } from 'react';
import { attempt, fail, ok, usePending, type Result } from '@/core/api';
import { setVideoCalls as sendVideoCalls } from '@/core/api/__generated__/chats/chats';
import { putVideoCalls } from '../calls-store';
import type { VideoCalls } from '../types';

/** CHA-100: my switch, shown at once and put back when the API refuses. */
export function useSetVideoCalls() {
  const { pending, track } = usePending();
  const setVideoCalls = useCallback(
    (conversationId: string, current: VideoCalls, enabled: boolean): Promise<Result> =>
      track(async () => {
        putVideoCalls(conversationId, { ...current, mine: enabled, unlocked: enabled && current.theirs });
        const result = await attempt(() => sendVideoCalls(conversationId, { enabled }));
        if (result.ok) {
          putVideoCalls(conversationId, result.value.videoCalls);
          return ok();
        }
        putVideoCalls(conversationId, current);
        return fail(result.error);
      }),
    [track],
  );
  return { setVideoCalls, pending };
}
