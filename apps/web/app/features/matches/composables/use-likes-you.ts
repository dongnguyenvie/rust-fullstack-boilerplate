import { useEventListener } from '@vueuse/core';
import { useQuery } from 'villus';
import { LikesYouDocument, type LikesYouQuery } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useItsAMatch } from './use-its-a-match';
import { useSafety } from '~/features/safety/composables/use-safety';
import { computed, onMounted, ref, watch } from 'vue';

/** MAT-28: page size of the Gold likes list. */
const LIKES_PAGE = 20;

/**
 * Likes you (MAT-25..29, MAT-44): the count for everyone, blurred tiles for
 * free and Plus, real profiles for Gold (`unlocked`). Refetched on focus and
 * after every match change.
 */
export function useLikesYou() {
  const result = ref<LikesYouQuery['likesYou'] | null>(null);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  const loadMoreError = ref<ApiFailure | null>(null);
  const refreshError = ref<ApiFailure | null>(null);
  const { version } = useItsAMatch();

  const query = useQuery({
    query: LikesYouDocument,
    variables: { input: { first: LIKES_PAGE, after: null as string | null } },
    fetchOnMount: false,
  });

  async function refresh() {
    if (!result.value) status.value = 'loading';
    const { data, error } = await query.execute({ variables: { input: { first: LIKES_PAGE, after: null } } });
    if (error || !data) {
      if (!result.value) status.value = 'error';
      else refreshError.value = operationFailure(error);
      return;
    }
    refreshError.value = null;
    result.value = data.likesYou;
    status.value = 'ready';
  }

  async function loadMore() {
    const current = result.value;
    const after = current?.pageInfo.hasNextPage ? (current.pageInfo.endCursor ?? null) : null;
    if (!current || !after || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    const { data, error } = await query.execute({ variables: { input: { first: LIKES_PAGE, after } } });
    loadingMore.value = false;
    if (!data) {
      loadMoreError.value = operationFailure(error);
      return;
    }
    const held = new Set(current.profiles.map((like) => like.profile.userId));
    result.value = {
      ...data.likesYou,
      profiles: [
        ...current.profiles,
        ...data.likesYou.profiles.filter((like) => !held.has(like.profile.userId)),
      ],
    };
  }

  /** A like or pass from the list takes the card out at once (MAT-28). */
  function drop(userId: string) {
    const current = result.value;
    if (!current) return;
    const profiles = current.profiles.filter((like) => like.profile.userId !== userId);
    const count = Math.max(0, current.count - (current.profiles.length - profiles.length));
    result.value = { ...current, profiles, count };
  }

  onMounted(refresh);
  watch(version, () => void refresh());
  useEventListener(window, 'focus', () => void refresh());
  const { blocked } = useSafety();
  watch(blocked, (ids) => ids.forEach(drop));

  return {
    result,
    status,
    count: computed(() => result.value?.count ?? 0),
    unlocked: computed(() => result.value?.unlocked ?? false),
    hasMore: computed(() => !!result.value?.pageInfo.hasNextPage),
    loadingMore,
    loadMoreError,
    refreshError,
    refresh,
    loadMore,
    drop,
  };
}
