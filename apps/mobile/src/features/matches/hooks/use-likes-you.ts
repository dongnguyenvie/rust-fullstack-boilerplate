import { useCallback, useRef, useState } from 'react';
import { SwipeAction } from '@repo/core';
import { attempt, fail, ok, type ApiError, type LikesYouPage, type Result } from '@/core/api';
import { likesYou } from '@/core/api/__generated__/matches/matches';
import { swipe as sendSwipe } from '@/core/api/__generated__/swipes/swipes';
import { celebrate } from '../celebrate';

export type LikePreview = NonNullable<LikesYouPage['previews']>[number];
export type LikeCard = NonNullable<LikesYouPage['profiles']>[number];
type LikesYou = Omit<LikesYouPage, 'previews' | 'profiles'> & {
  previews: LikePreview[];
  profiles: LikeCard[];
};

const toLikesYou = (page: LikesYouPage): LikesYou => ({
  ...page,
  previews: page.previews ?? [],
  profiles: page.profiles ?? [],
});
/** A swipe from the Likes You grid: never a super like. */
export type LikeAction = Exclude<SwipeAction, SwipeAction.SUPER_LIKE>;

/** MAT-28: Gold list page size. */
const PAGE_SIZE = 20;

/**
 * Likes you (MAT-25..29): count, blurred previews for free members, full cards with the
 * `LIKES_YOU` entitlement. Like or pass is a normal swipe; a like opens "It's a match".
 */
export function useLikesYou() {
  const [data, setData] = useState<LikesYou | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [refreshError, setRefreshError] = useState<ApiError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiError | null>(null);
  const cursor = useRef<string | null>(null);
  const loadingMore = useRef(false);
  const generation = useRef(0);
  /** Whether rows are on screen, so a failed refetch keeps them (ENG-100). */
  const hasData = useRef(false);

  /** `silent`: a background refetch (tab focus, after a swipe) without the pull-to-refresh spinner. */
  const refresh = useCallback(async (silent = false) => {
    const gen = ++generation.current;
    if (!silent) setRefreshing(true);
    setRefreshError(null);
    const result = await attempt(() => likesYou({ first: PAGE_SIZE }));
    if (gen !== generation.current) return;
    setRefreshing(false);
    if (!result.ok) {
      const reason = result.error;
      if (hasData.current) return setRefreshError(reason);
      setError(reason);
      return setStatus('error');
    }
    const next = toLikesYou(result.value);
    setError(null);
    cursor.current = next.pageInfo.hasNextPage ? (next.pageInfo.endCursor ?? null) : null;
    hasData.current = true;
    setData(next);
    setStatus('ready');
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingMore.current || !cursor.current || !data?.unlocked) return;
    const gen = generation.current;
    loadingMore.current = true;
    setLoadMoreError(null);
    try {
      const after = cursor.current;
      const result = await attempt(() => likesYou({ first: PAGE_SIZE, after }));
      if (gen !== generation.current) return;
      if (!result.ok) return setLoadMoreError(result.error);
      const next = toLikesYou(result.value);
      cursor.current = next.pageInfo.hasNextPage ? (next.pageInfo.endCursor ?? null) : null;
      setData((held) => {
        if (!held) return next;
        const seen = new Set(held.profiles.map((p) => p.profile.userId));
        return {
          ...held,
          profiles: [...held.profiles, ...next.profiles.filter((p) => !seen.has(p.profile.userId))],
        };
      });
    } finally {
      loadingMore.current = false;
    }
  }, [data?.unlocked]);

  /** Like or pass a liker; the card leaves the list at once and comes back on failure. */
  const swipe = useCallback(
    async (card: LikeCard, action: LikeAction): Promise<Result> => {
      const userId = card.profile.userId;
      setData(
        (held) =>
          held && {
            ...held,
            count: Math.max(0, held.count - 1),
            profiles: held.profiles.filter((p) => p.profile.userId !== userId),
          },
      );
      const result = await attempt(() => sendSwipe({ targetId: userId, action }));
      if (result.ok) {
        if (result.value.match) celebrate(result.value.match);
        return ok();
      }
      const err = result.error;
      // Already swiped elsewhere, or the liker left: the card stays gone.
      if (err.code !== 'ALREADY_SWIPED' && err.code !== 'NOT_FOUND') void refresh(true);
      return fail(err);
    },
    [refresh],
  );

  return { data, status, error, refreshing, refreshError, loadMoreError, refresh, loadMore, swipe };
}
