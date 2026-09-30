import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { readAuthError } from '@/features/auth';
import type { MyInviteQuery as MyInviteResult } from '@/graphql/graphql';
import { ApplyInviteCodeMutation, MyInviteQuery } from './subscriptions.graphql';

export type MyInvite = MyInviteResult['myInvite'];

/** Invite friends (SUB-31..36): the member's link and progress, and entering a friend's code. */
export function useInvite() {
  const client = useClient();
  const [invite, setInvite] = useState<MyInvite | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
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
    async (code: string): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const { data, error: failure } = await client.mutation(ApplyInviteCodeMutation, { code }).toPromise();
        if (!data) {
          setError(failure ? readAuthError(failure).code : 'UNKNOWN');
          return false;
        }
        setInvite(data.applyInviteCode);
        return true;
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  return { invite, status, error, busy, refresh, apply };
}
