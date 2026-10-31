import { ignoreError } from '~/core/analytics/report-error';
import { markMatchSeen } from '~/core/api/__generated__/member/matches/matches';

/** MAT-12: closing "It's a match" or opening the match profile marks the match seen; nobody waits for it. */
export function useMarkMatchSeen() {
  function markSeen(matchId: string) {
    void markMatchSeen(matchId).catch(ignoreError('the dot is cleared again next time'));
  }

  return { markSeen };
}
