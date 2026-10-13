import type { ErrorCode } from '@repo/core';

/** What an `ACCOUNT_BANNED` / `ACCOUNT_SUSPENDED` sign-in left for the appeal page (MOD-81, MOD-89). */
export interface PendingAppeal {
  code: typeof ErrorCode.ACCOUNT_BANNED | typeof ErrorCode.ACCOUNT_SUSPENDED;
  until: string | null;
  reasonCategory: string | null;
  /** NONE, PENDING, UPHELD, OVERTURNED or UNAVAILABLE. */
  appealStatus: string;
  /** Single-use, 30 min; only with `NONE`. */
  appealToken: string | null;
}

/** In memory only: the token is single-use and short-lived, so it never goes into the URL or storage. */
export function usePendingAppeal() {
  return useState<PendingAppeal | null>('hf-pending-appeal', () => null);
}
