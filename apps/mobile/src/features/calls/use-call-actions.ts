import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { SetVideoCallsDocument, StartCallDocument } from '@/graphql';
import { openCallScreen, putCall, putVideoCalls } from './calls-store';
import type { VideoCalls } from './types';

/** CHA-109: rings the other member and opens the call screen. */
export function useStartCall() {
  const client = useClient();
  const [starting, setStarting] = useState(false);
  const start = useCallback(
    async (conversationId: string): Promise<Result> => {
      setStarting(true);
      const { data, error } = await client.mutation(StartCallDocument, { input: { conversationId } }).toPromise();
      setStarting(false);
      if (!data) return fail(readApiError(error));
      const { call } = data.startCall;
      putCall(call, call.join);
      openCallScreen(call.id);
      return ok();
    },
    [client],
  );
  return { start, starting };
}

/** CHA-100: my switch, shown at once and put back when the API refuses. */
export function useSetVideoCalls() {
  const client = useClient();
  return useCallback(
    async (conversationId: string, current: VideoCalls, enabled: boolean): Promise<Result> => {
      putVideoCalls(conversationId, { ...current, mine: enabled, unlocked: enabled && current.theirs });
      const { data, error } = await client.mutation(SetVideoCallsDocument, { input: { conversationId, enabled } }).toPromise();
      if (data) {
        putVideoCalls(conversationId, data.setVideoCalls.videoCalls);
        return ok();
      }
      putVideoCalls(conversationId, current);
      return fail(readApiError(error));
    },
    [client],
  );
}
