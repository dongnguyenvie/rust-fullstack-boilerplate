import { useCallback } from 'react';
import { attempt, fail, ok, usePending, type Result } from '@/core/api';
import { startCall } from '@/core/api/__generated__/chats/chats';
import { openCallScreen, putCall } from '../calls-store';

/** CHA-109: rings the other member and opens the call screen. */
export function useStartCall() {
  const { pending, track } = usePending();
  const start = useCallback(
    (conversationId: string): Promise<Result> =>
      track(async () => {
        const result = await attempt(() => startCall(conversationId));
        if (!result.ok) return fail(result.error);
        const { call } = result.value;
        putCall(call, call.join);
        openCallScreen(call.id);
        return ok();
      }),
    [track],
  );
  return { start, pending };
}
