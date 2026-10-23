import type { Match } from '@core/prisma/generated';

// Shared by the matches services, `MatchesSwipeMatcher` and `MatchExpiryService`.

/** What `createIfMutual` found: the match, and whether this call made it. */
export interface MatchCreation {
  match: Match;
  created: boolean;
  secondSwiperId: string;
  firstSwiperId: string;
}

/** The pair in storage order (MAT-2). */
export function orderedPair(a: string, b: string): { low: string; high: string } {
  return a < b ? { low: a, high: b } : { low: b, high: a };
}

/** MAT-64: one extend per match, before it is due. */
export function canExtend(match: Match, now = new Date()): boolean {
  return !match.unmatchedAt && !match.extendedAt && !!match.expiresAt && match.expiresAt > now;
}
