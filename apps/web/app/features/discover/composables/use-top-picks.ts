import { ErrorCode } from '@repo/core';
import { useQuery } from 'villus';
import { DiscoverMyProfileDocument, TopPicksDocument, type TopPicksQuery } from '~/graphql';
import { operationFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

export type TopPicksStatus = 'loading' | 'ready' | 'error' | 'locationRequired';

/**
 * Today's Top Picks (DIS-123..126): the set as the API returns it, plus the
 * viewer's own interests for the shared-interest chip. A swipe drops the pick
 * at once; the API leaves it out from then on.
 */
export function useTopPicks() {
  const result = ref<TopPicksQuery['topPicks'] | null>(null);
  const status = ref<TopPicksStatus>('loading');
  const myInterests = ref<string[]>([]);

  const query = useQuery({ query: TopPicksDocument, fetchOnMount: false });
  const interestsQuery = useQuery({ query: DiscoverMyProfileDocument, fetchOnMount: false });

  async function refresh() {
    if (!result.value) status.value = 'loading';
    const [{ data, error }, mine] = await Promise.all([
      query.execute(),
      myInterests.value.length ? Promise.resolve(null) : interestsQuery.execute(),
    ]);
    if (mine?.data) myInterests.value = mine.data.myProfile.profile.interests;
    if (error || !data) {
      if (error && operationFailure(error).code === ErrorCode.LOCATION_REQUIRED)
        status.value = 'locationRequired';
      else if (!result.value) status.value = 'error';
      return;
    }
    result.value = data.topPicks;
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
