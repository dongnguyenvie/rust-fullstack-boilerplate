import { useMemo } from 'react';
import { attempt } from '@/core/api';
import {
  activeCall,
  answerCall,
  declineCall,
  endCall,
  keepCallAlive,
} from '@/core/api/__generated__/chats/chats';
import { putCall } from '../calls-store';

/**
 * The call screen's server side (CHA-110..120): every result lands in the calls store, which drives the screen.
 * The calls are fire-and-continue: a failed end or decline leaves the call to the server's own timeouts (CHA-113).
 */
export function useCallSession(callId: string) {
  return useMemo(
    () => ({
      async end() {
        const result = await attempt(() => endCall(callId));
        if (result.ok) putCall(result.value.call);
      },
      /** Opened from a push or a link: the call may not be known here yet (CHA-118). */
      async loadActive() {
        const result = await attempt(() => activeCall());
        if (result.ok && result.value.call?.id === callId) putCall(result.value.call);
      },
      /** CHA-113: `false` when the call is already final. */
      async keepAlive(): Promise<boolean> {
        const result = await attempt(() => keepCallAlive(callId));
        return !result.ok || result.value.ok !== false;
      },
      /** True once this device has the join. */
      async answer(): Promise<boolean> {
        const result = await attempt(() => answerCall(callId));
        if (!result.ok) return false;
        putCall(result.value.call, result.value.call.join);
        return true;
      },
      async decline() {
        const result = await attempt(() => declineCall(callId));
        if (result.ok) putCall(result.value.call);
      },
    }),
    [callId],
  );
}
