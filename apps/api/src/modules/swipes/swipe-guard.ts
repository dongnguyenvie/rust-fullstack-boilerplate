/**
 * SAF-24, SAF-27: hard swipe rate limits. Swipes call it before every new swipe
 * (passes included); the safety module binds the implementation.
 */
export const SWIPE_GUARD = Symbol('SWIPE_GUARD');

export interface SwipeGuard {
  /** Counts one swipe; returns when the member may swipe again if over a limit, else null. */
  consume(userId: string, now?: Date): Promise<Date | null>;
}
