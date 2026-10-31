import { useEventListener } from '@vueuse/core';
import { likesYou } from '~/core/api/__generated__/member/matches/matches';
import type { LikePreview, LikesYouPage, LikesYouProfile } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { useItsAMatch } from './use-its-a-match';
import { useSafety } from '~/features/safety';
import { computed, onMounted, ref, watch } from 'vue';

/** MAT-28: page size of the Gold likes list. */
const LIKES_PAGE = 20;

/** The Likes you page with the lists the API leaves null made empty. */
export type LikesYouResult = Omit<LikesYouPage, 'profiles' | 'previews'> & {
  profiles: LikesYouProfile[];
  previews: LikePreview[];
};

function toResult(page: LikesYouPage): LikesYouResult {
  return { ...page, profiles: page.profiles ?? [], previews: page.previews ?? [] };
}

/**
 * Likes you (MAT-25..29, MAT-44): the count for everyone, blurred tiles for
 * free and Plus, real profiles for Gold (`unlocked`). Refetched on focus and
 * after every match change.
 */
export function useLikesYou() {
  const result = ref<LikesYouResult | null>(null);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  const loadMoreError = ref<ApiFailure | null>(null);
  const refreshError = ref<ApiFailure | null>(null);
  const { version } = useItsAMatch();

  async function refresh() {
    if (!result.value) status.value = 'loading';
    try {
      const page = await likesYou({ first: LIKES_PAGE });
      refreshError.value = null;
      result.value = toResult(page);
      status.value = 'ready';
    } catch (error) {
      if (!result.value) status.value = 'error';
      else refreshError.value = errorFailure(error);
    }
  }

  async function loadMore() {
    const current = result.value;
    const after = current?.pageInfo.hasNextPage ? (current.pageInfo.endCursor ?? null) : null;
    if (!current || !after || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    try {
      const page = toResult(await likesYou({ first: LIKES_PAGE, after }));
      const held = new Set(current.profiles.map((like) => like.profile.userId));
      result.value = {
        ...page,
        profiles: [...current.profiles, ...page.profiles.filter((like) => !held.has(like.profile.userId))],
      };
    } catch (error) {
      loadMoreError.value = errorFailure(error);
    } finally {
      loadingMore.value = false;
    }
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
