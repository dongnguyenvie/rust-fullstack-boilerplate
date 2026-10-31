import { useCallback, useEffect, useState } from 'react';
import { applyInviteCode, myInvite } from '@/core/api/__generated__/subscriptions/subscriptions';
import { attempt, fail, ok, usePending, type ApiError, type MyInvite, type Result } from '@/core/api';

export type { MyInvite };

/** Invite friends (SUB-31..36): the member's link and progress, and entering a friend's code. */
export function useInvite() {
  const [invite, setInvite] = useState<MyInvite | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const { pending, track } = usePending();

  const refresh = useCallback(async () => {
    const result = await attempt(myInvite);
    if (result.ok) {
      setInvite(result.value.invite);
      setError(null);
      setStatus('ready');
    } else {
      setError(result.error);
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const apply = useCallback(
    (code: string): Promise<Result> =>
      track(async () => {
        const result = await attempt(() => applyInviteCode({ code }));
        if (!result.ok) return fail(result.error);
        setInvite(result.value.invite);
        return ok();
      }),
    [track],
  );

  return { invite, status, error, pending, reload: refresh, apply };
}
