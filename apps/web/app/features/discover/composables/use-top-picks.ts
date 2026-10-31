import { ErrorCode } from '@repo/core';
import { topPicks } from '~/core/api/__generated__/member/discovery/discovery';
import { myProfile } from '~/core/api/__generated__/member/profiles/profiles';
import { errorFailure } from '~/core/api/api-errors';
import { toTopPicksResult, type TopPicksResult } from '../discover-types';
import { ref } from 'vue';

export type TopPicksStatus = 'loading' | 'ready' | 'error' | 'locationRequired';

/**
 * Today's Top Picks (DIS-123..126): the set as the API returns it, plus the
 * viewer's own interests for the shared-interest chip. A swipe drops the pick
 * at once; the API leaves it out from then on.
 */
export function useTopPicks() {
  const result = ref<TopPicksResult | null>(null);
  const status = ref<TopPicksStatus>('loading');
  const myInterests = ref<string[]>([]);

  async function refresh() {
    if (!result.value) status.value = 'loading';
    const [picks, mine] = await Promise.allSettled([
      topPicks(),
      myInterests.value.length ? Promise.resolve(null) : myProfile(),
    ]);
    if (mine.status === 'fulfilled' && mine.value) myInterests.value = mine.value.profile.interests ?? [];
    if (picks.status === 'rejected') {
      if (errorFailure(picks.reason).code === ErrorCode.LOCATION_REQUIRED) status.value = 'locationRequired';
      else if (!result.value) status.value = 'error';
      return;
    }
    result.value = toTopPicksResult(picks.value);
    status.value = 'ready';
  }

  function drop(userId: string) {
    const current = result.value;
    if (!current) return;
    const cards = current.cards.filter((card) => card.userId !== userId);
    result.value = {
      ...current,
      cards,
      total: Math.max(0, current.total - (current.cards.length - cards.length)),
    };
  }

  /** First interest the pick shares with the viewer, for the chip. */
  function sharedInterest(interests: string[]): string | null {
    return interests.find((key) => myInterests.value.includes(key)) ?? null;
  }

  return { result, status, refresh, drop, sharedInterest };
}
