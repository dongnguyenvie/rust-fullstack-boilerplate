import { useCallback, useRef, useState } from 'react';
import { useClient } from 'urql';
import { SwipeAction } from '@repo/core';
import { fail, ok, readApiError, type ApiError, type Result } from '@/core/graphql';
import { LikesYouDocument, SwipeDocument } from '@/graphql';
import type { LikesYouQuery } from '@/graphql';
import { celebrate } from '../celebrate';

type LikesYou = LikesYouQuery['likesYou'];
export type LikePreview = LikesYou['previews'][number];
export type LikeCard = LikesYou['profiles'][number];
/** A swipe from the Likes You grid: never a super like. */
export type LikeAction = Exclude<SwipeAction, SwipeAction.SUPER_LIKE>;

/** MAT-28: Gold list page size. */
const PAGE_SIZE = 20;

/**
 * Likes you (MAT-25..29): count, blurred previews for free members, full cards with the
 * `LIKES_YOU` entitlement. Like or pass is a normal swipe; a like opens "It's a match".
 */
export function useLikesYou() {
  const client = useClient();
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
  const refresh = useCallback(
    async (silent = false) => {
      const gen = ++generation.current;
      if (!silent) setRefreshing(true);
      setRefreshError(null);
      const { data: next, error: failure } = await client
        .query(LikesYouDocument, { input: { first: PAGE_SIZE } }, { requestPolicy: 'network-only' })
        .toPromise();
      if (gen !== generation.current) return;
      setRefreshing(false);
      if (!next) {
        const reason = readApiError(failure);
        if (hasData.current) return setRefreshError(reason);
        setError(reason);
        return setStatus('error');
      }
      setError(null);
      cursor.current = next.likesYou.pageInfo.hasNextPage ? (next.likesYou.pageInfo.endCursor ?? null) : null;
      hasData.current = true;
      setData(next.likesYou);
      setStatus('ready');
    },
    [client],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore.current || !cursor.current || !data?.unlocked) return;
    const gen = generation.current;
    loadingMore.current = true;
    setLoadMoreError(null);
    try {
      const { data: next, error: failure } = await client
        .query(
          LikesYouDocument,
          { input: { first: PAGE_SIZE, after: cursor.current } },
          { requestPolicy: 'network-only' },
        )
        .toPromise();
      if (gen !== generation.current) return;
      if (!next) return setLoadMoreError(readApiError(failure));
      cursor.current = next.likesYou.pageInfo.hasNextPage ? (next.likesYou.pageInfo.endCursor ?? null) : null;
      setData((held) => {
        if (!held) return next.likesYou;
        const seen = new Set(held.profiles.map((p) => p.profile.userId));
        return {
          ...held,
          profiles: [...held.profiles, ...next.likesYou.profiles.filter((p) => !seen.has(p.profile.userId))],
        };
      });
    } finally {
      loadingMore.current = false;
    }
  }, [client, data?.unlocked]);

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
      const { data: result, error } = await client
        .mutation(SwipeDocument, { input: { targetId: userId, action } })
        .toPromise();
      if (result) {
        if (result.swipe.match) celebrate(result.swipe.match);
        return ok();
      }
      const err = readApiError(error);
      // Already swiped elsewhere, or the liker left: the card stays gone.
      if (err.code !== 'ALREADY_SWIPED' && err.code !== 'NOT_FOUND') void refresh(true);
      return fail(err);
    },
    [client, refresh],
  );

  return { data, status, error, refreshing, refreshError, loadMoreError, refresh, loadMore, swipe };
}
