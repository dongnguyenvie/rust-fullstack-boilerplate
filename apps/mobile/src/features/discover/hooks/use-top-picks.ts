import { useCallback, useRef, useState } from 'react';
import { attempt, fail, ok, type LikePreview, type Result, type TopPicksPage } from '@/core/api';
import { topPicks } from '@/core/api/__generated__/discovery/discovery';
import { swipe as sendSwipe, swipeLimits } from '@/core/api/__generated__/swipes/swipes';
import { celebrate } from '@/features/matches';
import { ACTION, toDeckCard, type DeckError, type Direction } from './use-deck';
import type { DeckCard, SwipeLimits } from '../types';

/** Today's set with the card and locked lists never null. */
export type TopPicks = Omit<TopPicksPage, 'cards' | 'locked'> & { cards: DeckCard[]; locked: LikePreview[] };

/**
 * Top Picks (DIS-123..126): today's set, refetched on focus. A swipe is the ordinary
 * `swipe`; the pick leaves the grid at once and comes back when the swipe fails.
 */
export function useTopPicks() {
  const [data, setData] = useState<TopPicks | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<DeckError | null>(null);
  const [limits, setLimits] = useState<SwipeLimits | null>(null);
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const gen = ++generation.current;
    const [picks, limitsResult] = await Promise.all([attempt(topPicks), attempt(swipeLimits)]);
    if (gen !== generation.current) return;
    if (limitsResult.ok) setLimits(limitsResult.value.limits);
    if (!picks.ok) {
      setError(picks.error);
      return setStatus((s) => (s === 'ready' ? s : 'error'));
    }
    setError(null);
    setData({
      ...picks.value,
      cards: (picks.value.cards ?? []).map(toDeckCard),
      locked: picks.value.locked ?? [],
    });
    setStatus('ready');
  }, []);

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
      const result = await attempt(() => sendSwipe({ targetId: card.userId, action: ACTION[direction] }));
      if (result.ok) {
        setLimits(result.value.limits);
        if (result.value.match) celebrate(result.value.match);
        return ok();
      }
      const err: DeckError = result.error;
      // Already swiped elsewhere or no longer a candidate: the pick stays gone.
      if (err.code !== 'ALREADY_SWIPED' && err.code !== 'NOT_FOUND') void refresh();
      return fail(err);
    },
    [refresh],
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
