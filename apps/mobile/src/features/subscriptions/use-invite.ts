import { useCallback, useEffect, useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, type ApiError, type Result } from '@/lib/graphql';
import { ApplyInviteCodeDocument, MyInviteDocument } from '@/graphql';
import type { MyInviteQuery } from '@/graphql';

export type MyInvite = MyInviteQuery['myInvite']['invite'];

/** Invite friends (SUB-31..36): the member's link and progress, and entering a friend's code. */
export function useInvite() {
  const client = useClient();
  const [invite, setInvite] = useState<MyInvite | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error: failure } = await client.query(MyInviteDocument, {}, { requestPolicy: 'network-only' }).toPromise();
    if (data) {
      setInvite(data.myInvite.invite);
      setError(null);
      setStatus('ready');
    } else {
      setError(readApiError(failure));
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
        const { data, error } = await client.mutation(ApplyInviteCodeDocument, { input: { code } }).toPromise();
        if (!data) return fail(readApiError(error));
        setInvite(data.applyInviteCode.invite);
        return ok();
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  return { invite, status, error, busy, reload: refresh, apply };
}
