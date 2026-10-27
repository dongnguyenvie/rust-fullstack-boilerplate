import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useClient } from 'urql';
import { SwipeAction } from '@repo/core';
import { fail, ok, readApiError, type ApiError, type Result } from '@/core/graphql';
import {
  DiscoveryDeckDocument,
  ExploreDeckDocument,
  RewindDocument,
  SwipeDocument,
  SwipeLimitsDocument,
} from '@/graphql';
import type { SwipeMutation } from '@/graphql';
import type { DeckCard, SwipeLimits } from '../types';

export type Direction = 'left' | 'right' | 'up';
/** DIS-28 / MAT-10: the "It's a match" payload. */
export type SwipeMatch = NonNullable<SwipeMutation['swipe']['match']>;

/** Discover error: an API code plus `resetsAt` for the limit codes (DIS-31, DIS-41). */
export type DeckError = ApiError & { resetsAt?: string };

/** Deck screen states besides "showing cards". */
export type DeckStatus = 'loading' | 'ready' | 'exhausted' | 'paused' | 'locationRequired' | 'error';

export const ACTION: Record<Direction, SwipeAction> = {
  right: SwipeAction.LIKE,
  left: SwipeAction.PASS,
  up: SwipeAction.SUPER_LIKE,
};
const DIRECTION: Record<SwipeAction, Direction> = { LIKE: 'right', PASS: 'left', SUPER_LIKE: 'up' };

const PAGE_SIZE = 10;
/** DIS-12: ask for the next page when this many unswiped cards remain. */
const PREFETCH_AT = 3;
/** Swiped cards kept so a rewind can put the card back without a refetch (DIS-50). */
const HISTORY = 10;

type Options = {
  /** DIS-28: a like or super like created a match. The It's-a-match screen hangs off this. */
  onMatch: (match: SwipeMatch, card: DeckCard) => void;
  /** A limit code from a swipe that already left the screen (the card is back on top). */
  onLimit: (error: DeckError) => void;
  /** Any other failure that put the card back. */
  onFailed: (error: DeckError) => void;
  /** DIS-131: an Explore theme key; the deck then comes from `exploreDeck`. */
  theme?: string;
};

/** The top card returned to the deck, and the side it should come back from. */
export type Returning = { userId: string; from: Direction };

/**
 * The Discover deck: pages from `discoveryDeck` (or `exploreDeck` for a theme), optimistic swipes (the card leaves at
 * once, `swipe` runs in the background, a failure puts it back), `swipeLimits` and rewind.
 */
export function useDeck({ onMatch, onLimit, onFailed, theme }: Options) {
  const client = useClient();
  const [cards, setCards] = useState<DeckCard[]>([]);
  const [status, setStatus] = useState<DeckStatus>('loading');
  const [error, setError] = useState<DeckError | null>(null);
  const [widened, setWidened] = useState<{ distance: boolean; age: boolean } | null>(null);
  const [limits, setLimits] = useState<SwipeLimits | null>(null);
  const [returning, setReturning] = useState<Returning | null>(null);
  const [rewinding, setRewinding] = useState(false);

  const cursor = useRef<string | null>(null);
  const exhausted = useRef(false);
  const fetchingPage = useRef(false);
  const history = useRef<{ card: DeckCard; direction: Direction }[]>([]);
  const pending = useRef(new Set<Promise<unknown>>());
  const generation = useRef(0);
  const callbacks = useRef({ onMatch, onLimit, onFailed });
  callbacks.current = { onMatch, onLimit, onFailed };

  const refreshLimits = useCallback(async () => {
    const { data } = await client
      .query(SwipeLimitsDocument, {}, { requestPolicy: 'network-only' })
      .toPromise();
    if (data) setLimits(data.swipeLimits.limits);
  }, [client]);

  const loadPage = useCallback(
    async (reset: boolean) => {
      if (fetchingPage.current && !reset) return;
      const gen = reset ? ++generation.current : generation.current;
      fetchingPage.current = true;
      if (reset) {
        cursor.current = null;
        exhausted.current = false;
        setStatus('loading');
      }
      try {
        const vars = { first: PAGE_SIZE, after: cursor.current };
        const { data, error: failure } = theme
          ? await client
              .query(ExploreDeckDocument, { input: { ...vars, theme } }, { requestPolicy: 'network-only' })
              .toPromise()
              .then((r) => ({
                data: r.data ? { discoveryDeck: r.data.exploreDeck } : undefined,
                error: r.error,
              }))
          : await client
              .query(DiscoveryDeckDocument, { input: vars }, { requestPolicy: 'network-only' })
              .toPromise();
        if (gen !== generation.current) return;
        if (!data) {
          const err = readApiError<DeckError>(failure);
          setError(err);
          setStatus(err.code === 'LOCATION_REQUIRED' ? 'locationRequired' : 'error');
          return;
        }
        const deck = data.discoveryDeck;
        cursor.current = deck.pageInfo.hasNextPage ? (deck.pageInfo.endCursor ?? null) : null;
        exhausted.current = deck.exhausted || !deck.pageInfo.hasNextPage;
        setError(null);
        setWidened(deck.widened ?? null);
        // First photo of every new card now; the rest when it reaches the top three.
        void Image.prefetch(deck.cards.flatMap((c) => c.photos.slice(0, 1).map((p) => p.url)));
        setCards((held) => {
          const base = reset ? [] : held;
          const seen = new Set(base.map((c) => c.userId));
          return [...base, ...deck.cards.filter((c) => !seen.has(c.userId))];
        });
        // An empty, exhausted deck is caught by the top-up effect below.
        setStatus(deck.paused ? 'paused' : 'ready');
      } finally {
        if (gen === generation.current) fetchingPage.current = false;
      }
    },
    [client, theme],
  );

  const reload = useCallback(() => {
    void loadPage(true);
    void refreshLimits();
  }, [loadPage, refreshLimits]);

  useEffect(reload, [reload]);

  // DIS-12: top up when few cards remain; an empty deck with nothing left is exhausted.
  useEffect(() => {
    if (status !== 'ready') return;
    if (cards.length <= PREFETCH_AT && !exhausted.current) void loadPage(false);
    else if (cards.length === 0 && exhausted.current) setStatus('exhausted');
  }, [cards.length, status, loadPage]);

  // All photos of the cards about to be seen.
  const topIds = cards
    .slice(0, 3)
    .map((c) => c.userId)
    .join(',');
  useEffect(() => {
    const urls = cards.slice(0, 3).flatMap((c) => c.photos.map((p) => p.url));
    if (urls.length) void Image.prefetch(urls);
  }, [topIds]);

  const putBack = useCallback((card: DeckCard, from: Direction) => {
    history.current = history.current.filter((h) => h.card.userId !== card.userId);
    setCards((held) => [card, ...held.filter((c) => c.userId !== card.userId)]);
    setReturning({ userId: card.userId, from });
    setStatus((s) => (s === 'exhausted' ? 'ready' : s));
  }, []);

  /** The card already left the screen: drop it, then send the swipe. */
  const swipe = useCallback(
    (card: DeckCard, direction: Direction) => {
      const action = ACTION[direction];
      setCards((held) => held.filter((c) => c.userId !== card.userId));
      setReturning(null);
      history.current = [{ card, direction }, ...history.current].slice(0, HISTORY);
      // Optimistic allowance, corrected by the response's `limits`.
      setLimits((l) => {
        if (!l) return l;
        if (action === SwipeAction.LIKE && l.likesRemaining != null)
          return { ...l, likesRemaining: Math.max(0, l.likesRemaining - 1) };
        // SUB-45: the plan allowance goes first, then the purchased balance.
        if (action === SwipeAction.SUPER_LIKE && l.superLikesRemaining != null) {
          return l.superLikesRemaining > 0
            ? { ...l, superLikesRemaining: l.superLikesRemaining - 1 }
            : { ...l, superLikesBalance: Math.max(0, l.superLikesBalance - 1) };
        }
        return l;
      });

      const run = client
        .mutation(SwipeDocument, { input: { targetId: card.userId, action } })
        .toPromise()
        .then(({ data, error: failure }) => {
          if (data) {
            setLimits(data.swipe.limits);
            if (data.swipe.match) callbacks.current.onMatch(data.swipe.match, card);
            return;
          }
          const err: DeckError = readApiError<DeckError>(failure);
          // Already swiped (another device) or no longer a candidate: the card stays gone.
          if (err.code === 'ALREADY_SWIPED' || err.code === 'NOT_FOUND') return;
          putBack(card, direction);
          void refreshLimits();
          if (err.code === 'LIKE_LIMIT_REACHED' || err.code === 'SUPER_LIKE_LIMIT_REACHED')
            callbacks.current.onLimit(err);
          else if (err.code === 'LOCATION_REQUIRED') setStatus('locationRequired');
          else if (err.code === 'PROFILE_PAUSED') void loadPage(true);
          else callbacks.current.onFailed(err);
        });
      pending.current.add(run);
      void run.finally(() => pending.current.delete(run));
    },
    [client, putBack, refreshLimits, loadPage],
  );

  /** A blocked or reported member (SAF-3) leaves the deck without a swipe and cannot come back by rewind. */
  const remove = useCallback((userId: string) => {
    history.current = history.current.filter((h) => h.card.userId !== userId);
    setCards((held) => held.filter((c) => c.userId !== userId));
  }, []);

  /** DIS-50: undo the last swipe and put that card back on top. */
  const rewind = useCallback(async (): Promise<Result<void, DeckError>> => {
    setRewinding(true);
    try {
      await Promise.allSettled([...pending.current]);
      const { data, error: failure } = await client.mutation(RewindDocument, {}).toPromise();
      if (!data) {
        void refreshLimits();
        return fail(readApiError<DeckError>(failure));
      }
      setLimits(data.rewind.limits);
      const { targetId, action } = data.rewind.swipe;
      const held = history.current.find((h) => h.card.userId === targetId);
      if (held) putBack(held.card, DIRECTION[action]);
      else void loadPage(true);
      return ok();
    } finally {
      setRewinding(false);
    }
  }, [client, putBack, refreshLimits, loadPage]);

  return {
    cards,
    status,
    error,
    widened,
    limits,
    returning,
    rewinding,
    swipe,
    rewind,
    remove,
    reload,
    refreshLimits,
  };
}
