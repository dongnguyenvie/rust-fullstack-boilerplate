import { useCallback, useRef, useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, type Result } from '@/core/graphql';
import { celebrate } from '@/features/matches';
import { SwipeDocument, SwipeLimitsDocument, TopPicksDocument } from '@/graphql';
import type { TopPicksQuery } from '@/graphql';
import { ACTION, type DeckError, type Direction } from './use-deck';
import type { DeckCard, SwipeLimits } from '../types';

export type TopPicks = TopPicksQuery['topPicks'];

/**
 * Top Picks (DIS-123..126): today's set, refetched on focus. A swipe is the ordinary
 * `swipe`; the pick leaves the grid at once and comes back when the swipe fails.
 */
export function useTopPicks() {
  const client = useClient();
  const [data, setData] = useState<TopPicks | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<DeckError | null>(null);
  const [limits, setLimits] = useState<SwipeLimits | null>(null);
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const gen = ++generation.current;
    const [picks, swipeLimits] = await Promise.all([
      client.query(TopPicksDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
      client.query(SwipeLimitsDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
    ]);
    if (gen !== generation.current) return;
    if (swipeLimits.data) setLimits(swipeLimits.data.swipeLimits.limits);
    if (!picks.data) {
      setError(readApiError<DeckError>(picks.error));
      return setStatus((s) => (s === 'ready' ? s : 'error'));
    }
    setError(null);
    setData(picks.data.topPicks);
    setStatus('ready');
  }, [client]);

  /** Succeeds once the swipe is stored; fails with the refusal. */
  const swipe = useCallback(
    async (card: DeckCard, direction: Direction): Promise<Result<void, DeckError>> => {
      const drop = (held: TopPicks | null) =>
        held && {
          ...held,
          total: Math.max(0, held.total - 1),
          cards: held.cards.filter((c) => c.userId !== card.userId),
        };
      setData(drop);
      const { data: result, error: failure } = await client
        .mutation(SwipeDocument, { input: { targetId: card.userId, action: ACTION[direction] } })
        .toPromise();
      if (result) {
        setLimits(result.swipe.limits);
        if (result.swipe.match) celebrate(result.swipe.match);
        return ok();
      }
      const err = readApiError<DeckError>(failure);
      // Already swiped elsewhere or no longer a candidate: the pick stays gone.
      if (err.code !== 'ALREADY_SWIPED' && err.code !== 'NOT_FOUND') void refresh();
      return fail(err);
    },
    [client, refresh],
  );

  /** A blocked or reported member (SAF-3) leaves the grid. */
  const remove = useCallback((userId: string) => {
    setData(
      (held) =>
        held && {
          ...held,
          total: Math.max(0, held.total - 1),
          cards: held.cards.filter((c) => c.userId !== userId),
        },
    );
  }, []);

  return { data, status, error, limits, refresh, swipe, remove };
}
