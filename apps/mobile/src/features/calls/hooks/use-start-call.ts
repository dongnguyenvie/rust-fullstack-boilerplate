import { useCallback } from 'react';
import { useClient } from 'urql';
import { StartCallDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { openCallScreen, putCall } from '../calls-store';

/** CHA-109: rings the other member and opens the call screen. */
export function useStartCall() {
  const client = useClient();
  const { pending, track } = usePending();
  const start = useCallback(
    (conversationId: string): Promise<Result> =>
      track(async () => {
        const { data, error } = await client
          .mutation(StartCallDocument, { input: { conversationId } })
          .toPromise();
        if (!data) return fail(readApiError(error));
        const { call } = data.startCall;
        putCall(call, call.join);
        openCallScreen(call.id);
        return ok();
      }),
    [client, track],
  );
  return { start, pending };
}
