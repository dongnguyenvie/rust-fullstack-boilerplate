import { useCallback, useRef, useState } from 'react';
import { useClient } from 'urql';
import { SwipeAction } from '@repo/core';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { LikesYouDocument, SwipeDocument } from '@/graphql';
import type { LikesYouQuery } from '@/graphql';
import { celebrate } from './celebrate';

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
  const cursor = useRef<string | null>(null);
  const loadingMore = useRef(false);
  const generation = useRef(0);

  /** `silent`: a background refetch (tab focus, after a swipe) without the pull-to-refresh spinner. */
  const refresh = useCallback(async (silent = false) => {
    const gen = ++generation.current;
    if (!silent) setRefreshing(true);
    const { data: next } = await client.query(LikesYouDocument, { input: { first: PAGE_SIZE } }, { requestPolicy: 'network-only' }).toPromise();
    if (gen !== generation.current) return;
    setRefreshing(false);
    if (!next) return setStatus((s) => (s === 'ready' ? s : 'error'));
    cursor.current = next.likesYou.pageInfo.hasNextPage ? (next.likesYou.pageInfo.endCursor ?? null) : null;
    setData(next.likesYou);
    setStatus('ready');
  }, [client]);

  const loadMore = useCallback(async () => {
    if (loadingMore.current || !cursor.current || !data?.unlocked) return;
    const gen = generation.current;
    loadingMore.current = true;
    try {
      const { data: next } = await client
        .query(LikesYouDocument, { input: { first: PAGE_SIZE, after: cursor.current } }, { requestPolicy: 'network-only' })
        .toPromise();
      if (!next || gen !== generation.current) return;
      cursor.current = next.likesYou.pageInfo.hasNextPage ? (next.likesYou.pageInfo.endCursor ?? null) : null;
      setData((held) => {
        if (!held) return next.likesYou;
        const seen = new Set(held.profiles.map((p) => p.profile.userId));
        return { ...held, profiles: [...held.profiles, ...next.likesYou.profiles.filter((p) => !seen.has(p.profile.userId))] };
      });
    } finally {
      loadingMore.current = false;
    }
  }, [client, data?.unlocked]);

  /** Like or pass a liker; the card leaves the list at once and comes back on failure. */
  const swipe = useCallback(
    async (card: LikeCard, action: LikeAction): Promise<Result> => {
      const userId = card.profile.userId;
      setData((held) => held && { ...held, count: Math.max(0, held.count - 1), profiles: held.profiles.filter((p) => p.profile.userId !== userId) });
      const { data: result, error } = await client.mutation(SwipeDocument, { input: { targetId: userId, action } }).toPromise();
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

  return { data, status, refreshing, refresh, loadMore, swipe };
}
