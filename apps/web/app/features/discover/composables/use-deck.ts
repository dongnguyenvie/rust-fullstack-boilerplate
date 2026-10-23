import { ErrorCode } from '@repo/core';
import { useMutation, useQuery, type CombinedError } from 'villus';
import {
  DiscoveryDeckDocument,
  ExploreDeckDocument,
  RewindDocument,
  SwipeAction,
  SwipeDocument,
  SwipeLimitsDocument,
  type DiscoveryDeckFieldsFragment,
  type ExploreDeckFieldsFragment,
  type SwipeLimitsFieldsFragment,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import type { ProfileCardData } from '~/features/profile-card';
import { useSafety } from '~/features/safety';
import { computed, ref, watch } from 'vue';

/** DIS-12: page size, and how few unswiped cards trigger the next page. */
const PAGE_SIZE = 10;
const PREFETCH_AT = 3;
/** Swiped cards kept so a rewind can put the card back without a refetch (DIS-50). */
const SWIPED_KEPT = 10;

/** Which filters the API loosened to fill the deck. */
type DeckWidened = NonNullable<DiscoveryDeckFieldsFragment['widened']>;
export type DeckStatus = 'loading' | 'ready' | 'error' | 'locationRequired';
export type LimitKind = 'like' | 'superLike';

export interface DeckMatch {
  matchId: string;
  conversationId: string | null;
  isSuperLike: boolean;
  card: ProfileCardData;
}

/**
 * The Discover deck (DIS-10..54, WEB-1..7). Cards leave the deck the moment
 * the member swipes (optimistic); a refusal puts the card back on top. The
 * next page is fetched while a few cards remain. Limits come from every swipe
 * result, so the buttons and the countdown are always current. With `theme`
 * the cards come from that Explore deck (DIS-131) instead; swiping is the same.
 */
export function useDeck(options: { onMatch?: (match: DeckMatch) => void; theme?: string } = {}) {
  const cards = ref<ProfileCardData[]>([]);
  const status = ref<DeckStatus>('loading');
  const cursor = ref<string | null>(null);
  const exhausted = ref(false);
  const paused = ref(false);
  const widened = ref<DeckWidened | null>(null);
  const limits = ref<SwipeLimitsFieldsFragment | null>(null);
  /** Which allowance ran out, for the limit dialog (DIS-31, DIS-41). */
  const limitReached = ref<{ kind: LimitKind; resetsAt: string | null } | null>(null);
  /** An action that failed for a reason the member should read (`discover.errors.<CODE>`, ENG-96). */
  const failure = ref<ApiFailure | null>(null);

  const swiped: ProfileCardData[] = [];
  const pageLoading = ref(false);
  let generation = 0;

  const deckQuery = useQuery({
    query: DiscoveryDeckDocument,
    variables: { input: { first: PAGE_SIZE, after: null as string | null } },
    fetchOnMount: false,
  });
  const exploreQuery = useQuery({
    query: ExploreDeckDocument,
    variables: { input: { theme: options.theme ?? '', first: PAGE_SIZE, after: null as string | null } },
    fetchOnMount: false,
  });
  const limitsQuery = useQuery({ query: SwipeLimitsDocument, fetchOnMount: false });
  const swipeMutation = useMutation(SwipeDocument);
  const rewindMutation = useMutation(RewindDocument);

  // SAF-3: someone blocked or reported from the profile leaves the deck at once.
  const { blocked } = useSafety();
  watch(blocked, (ids) => {
    cards.value = cards.value.filter((card) => !ids.includes(card.userId));
  });

  /** Paid members have no like cap (DIS-32), and only they can rewind (DIS-51). */
  const entitled = computed(() => limits.value !== null && limits.value.likesRemaining === null);

  /** A page of the deck; a page a newer `load()` superseded is dropped and counts as done. */
  async function fetchPage(after: string | null): Promise<ApiFailure | null> {
    const run = generation;
    pageLoading.value = true;
    const { page, error } = await requestPage(after);
    pageLoading.value = false;
    if (run !== generation) return null;
    if (error || !page) {
      const pageFailure = operationFailure(error);
      if (pageFailure.code === ErrorCode.LOCATION_REQUIRED) status.value = 'locationRequired';
      else if (!cards.value.length) status.value = 'error';
      return pageFailure;
    }
    const held = new Set([...cards.value, ...swiped].map((card) => card.userId));
    cards.value = [...cards.value, ...page.cards.filter((card) => !held.has(card.userId))];
    cursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
    exhausted.value = page.exhausted;
    paused.value = page.paused;
    widened.value = page.widened?.distance || page.widened?.age ? page.widened : null;
    status.value = 'ready';
    return null;
  }

  async function requestPage(after: string | null): Promise<{
    page: DiscoveryDeckFieldsFragment | ExploreDeckFieldsFragment | null;
    error: CombinedError | null;
  }> {
    if (options.theme) {
      const { data, error } = await exploreQuery.execute({
        variables: { input: { theme: options.theme, first: PAGE_SIZE, after } },
      });
      return { page: data?.exploreDeck ?? null, error };
    }
    const { data, error } = await deckQuery.execute({ variables: { input: { first: PAGE_SIZE, after } } });
    return { page: data?.discoveryDeck ?? null, error };
  }

  async function refreshLimits() {
    const { data } = await limitsQuery.execute();
    if (data) limits.value = data.swipeLimits.limits;
  }

  /** First page and limits; also the retry after an error or a new location. */
  async function refresh() {
    generation += 1;
    status.value = 'loading';
    cards.value = [];
    swiped.length = 0;
    cursor.value = null;
    exhausted.value = false;
    await Promise.all([fetchPage(null), refreshLimits()]);
  }

  function prefetch() {
    if (pageLoading.value || exhausted.value || !cursor.value) return;
    if (cards.value.length <= PREFETCH_AT) void fetchPage(cursor.value);
  }

  /** A spent allowance whose reset is still ahead; checked before the round trip. */
  function spent(action: SwipeAction): { kind: LimitKind; resetsAt: string | null } | null {
    const l = limits.value;
    if (!l) return null;
    const future = (iso: string | null | undefined) => !iso || new Date(iso).getTime() > Date.now();
    if (action === SwipeAction.LIKE && l.likesRemaining === 0 && future(l.likesResetAt)) {
      return { kind: 'like', resetsAt: l.likesResetAt ?? null };
    }
    if (action === SwipeAction.SUPER_LIKE && l.superLikesRemaining === 0 && future(l.superLikesResetAt)) {
      return { kind: 'superLike', resetsAt: l.superLikesResetAt };
    }
    return null;
  }

  /** False when the swipe must not start: the deck should keep the card where it is. */
  function canSwipe(action: SwipeAction): boolean {
    const blocked = spent(action);
    if (blocked) limitReached.value = blocked;
    return !blocked && cards.value.length > 0;
  }

  function remember(card: ProfileCardData) {
    swiped.unshift(card);
    swiped.length = Math.min(swiped.length, SWIPED_KEPT);
  }

  /** Swipes the top card. The card is gone at once; a refusal puts it back. */
  async function swipe(action: SwipeAction) {
    const card = cards.value[0];
    if (!card) return;
    failure.value = null;
    cards.value = cards.value.slice(1);
    prefetch();

    const { data, error } = await swipeMutation.execute({ input: { targetId: card.userId, action } });
    if (data) {
      limits.value = data.swipe.limits;
      remember(card);
      const match = data.swipe.match;
      if (match) {
        options.onMatch?.({
          matchId: match.matchId,
          conversationId: match.conversationId ?? null,
          isSuperLike: match.isSuperLike,
          card,
        });
      }
      return;
    }

    const refused = operationFailure(error);
    const resetsAt = typeof refused.extras.resetsAt === 'string' ? refused.extras.resetsAt : null;
    switch (refused.code) {
      // DIS-27: swiped already (another tab); DIS-26: no longer a candidate. Either way the card stays gone.
      case ErrorCode.ALREADY_SWIPED:
      case ErrorCode.NOT_FOUND:
        return;
      case ErrorCode.LIKE_LIMIT_REACHED:
        if (limits.value) limits.value = { ...limits.value, likesRemaining: 0, likesResetAt: resetsAt };
        limitReached.value = { kind: 'like', resetsAt };
        break;
      case ErrorCode.SUPER_LIKE_LIMIT_REACHED:
        if (limits.value) {
          limits.value = {
            ...limits.value,
            superLikesRemaining: 0,
            superLikesResetAt: resetsAt ?? limits.value.superLikesResetAt,
          };
        }
        limitReached.value = { kind: 'superLike', resetsAt };
        break;
      case ErrorCode.PROFILE_PAUSED:
        paused.value = true;
        break;
      // DIS-38: on TEMPORARILY_UNAVAILABLE the allowance counters are down; nothing was stored, so the card comes back for a later try.
      default:
        failure.value = refused;
    }
    cards.value = [card, ...cards.value.filter((c) => c.userId !== card.userId)];
  }

  /**
   * DIS-50: undo the last swipe and put that card back on top. Resolves to the failure;
   * `ENTITLEMENT_REQUIRED` is left to the caller (the upsell), any other is also kept in `failure`.
   */
  async function rewind(): Promise<ApiFailure | null> {
    failure.value = null;
    const { data, error } = await rewindMutation.execute({});
    if (!data) {
      const refused = operationFailure(error);
      if (refused.code === ErrorCode.ENTITLEMENT_REQUIRED) return refused;
      failure.value = refused;
      void refreshLimits();
      return refused;
    }
    limits.value = data.rewind.limits;
    const targetId = data.rewind.swipe.targetId;
    const index = swiped.findIndex((card) => card.userId === targetId);
    if (index >= 0) {
      const [card] = swiped.splice(index, 1);
      cards.value = [card!, ...cards.value.filter((c) => c.userId !== targetId)];
    } else {
      // Swiped before this page load: the next deck request includes them again (DIS-50).
      await refresh();
    }
    return null;
  }

  return {
    cards,
    status,
    exhausted,
    paused,
    widened,
    limits,
    entitled,
    limitReached,
    failure,
    loadingMore: pageLoading,
    rewinding: rewindMutation.isFetching,
    refresh,
    refreshLimits,
    canSwipe,
    swipe,
    rewind,
  };
}
