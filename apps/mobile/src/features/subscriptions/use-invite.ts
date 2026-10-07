import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import type { MyInviteQuery as MyInviteResult } from '@/graphql/graphql';
import { ApplyInviteCodeMutation, MyInviteQuery } from './subscriptions.graphql';

export type MyInvite = MyInviteResult['myInvite'];

/** Invite friends (SUB-31..36): the member's link and progress, and entering a friend's code. */
export function useInvite() {
  const client = useClient();
  const [invite, setInvite] = useState<MyInvite | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await client.query(MyInviteQuery, {}, { requestPolicy: 'network-only' }).toPromise();
    if (data) {
      setInvite(data.myInvite);
      setStatus('ready');
    } else {
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const apply = useCallback(
    async (code: string): Promise<Result> => {
      setBusy(true);
      try {
        const { data, error } = await client.mutation(ApplyInviteCodeMutation, { code }).toPromise();
        if (!data) return fail(readApiError(error));
        setInvite(data.applyInviteCode);
        return ok();
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  return { invite, status, busy, refresh, apply };
}
