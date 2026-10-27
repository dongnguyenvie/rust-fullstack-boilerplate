import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useClient } from 'urql';
import { AcknowledgeModerationNoticeDocument, MyModerationNoticesDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';

type Notice = { id: string; createdAt: string };

/**
 * MOD-36..38: the moderator warnings not yet acknowledged, checked on open and on every foreground;
 * a failed check keeps what is shown and the next foreground retries.
 */
export function useModerationNotices() {
  const client = useClient();
  const [notices, setNotices] = useState<Notice[]>([]);
  const { pending, track } = usePending();
  const inFlight = useRef(false);

  const reload = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const { data } = await client
      .query(MyModerationNoticesDocument, {}, { requestPolicy: 'network-only' })
      .toPromise();
    inFlight.current = false;
    if (data) setNotices(data.myModerationNotices.notices.map(({ id, createdAt }) => ({ id, createdAt })));
  }, [client]);

  useEffect(() => {
    void reload();
    const sub = AppState.addEventListener('change', (next) => next === 'active' && void reload());
    return () => sub.remove();
  }, [reload]);

  const acknowledge = (id: string): Promise<Result> =>
    track(async () => {
      const { error } = await client
        .mutation(AcknowledgeModerationNoticeDocument, { input: { id } })
        .toPromise();
      if (error) return fail(readApiError(error));
      setNotices((list) => list.filter((n) => n.id !== id));
      return ok();
    });

  return { current: notices[0] ?? null, acknowledge, pending };
}
