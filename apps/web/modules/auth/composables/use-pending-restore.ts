/** What an `ACCOUNT_PENDING_DELETION` sign-in left for the restore page (ACC-103). */
export interface PendingRestore {
  /** `null` once the purge date passed: only the unavailable message is shown. */
  restoreToken: string | null;
  purgeAt: string | null;
  redirect: string | null;
}

/** In memory only: the token is single-use and short-lived, so it never goes into the URL or storage. */
export function usePendingRestore() {
  return useState<PendingRestore | null>('hf-pending-restore', () => null);
}
