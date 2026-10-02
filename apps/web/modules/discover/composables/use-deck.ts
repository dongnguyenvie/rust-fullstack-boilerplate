import { useMutation, useQuery, type CombinedError } from 'villus';
import {
  DiscoveryDeckDocument,
  ExploreDeckDocument,
  RewindDocument,
  SwipeAction,
  SwipeDocument,
  SwipeLimitsDocument,
  type DeckPageFieldsFragment,
  type DeckWidened,
  type SwipeLimitsFieldsFragment,
} from '~/graphql/graphql';
import { operationFailure } from '~/modules/auth/auth-errors';
import type { ProfileCardData } from '~/modules/profile-card/profile-card-types';

/** DIS-12: page size, and how few unswiped cards trigger the next page. */
const PAGE_SIZE = 10;
const PREFETCH_AT = 3;
/** Swiped cards kept so a rewind can put the card back without a refetch (DIS-50). */
const SWIPED_KEPT = 10;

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
  /** An action failed for a reason the member should read (i18n key under `discover.errors`). */
  const failure = ref<string | null>(null);

  const swiped: ProfileCardData[] = [];
  const pageLoading = ref(false);
  let generation = 0;

  const deckQuery = useQuery({ query: DiscoveryDeckDocument, variables: { first: PAGE_SIZE, after: null as string | null }, fetchOnMount: false });
  const exploreQuery = useQuery({
    query: ExploreDeckDocument,
    variables: { theme: options.theme ?? '', first: PAGE_SIZE, after: null as string | null },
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

  async function fetchPage(after: string | null): Promise<boolean> {
    const run = generation;
    pageLoading.value = true;
    const { page, error } = await requestPage(after);
    pageLoading.value = false;
    if (run !== generation) return false;
    if (error || !page) {
      if (operationFailure(error!).code === 'LOCATION_REQUIRED') status.value = 'locationRequired';
      else if (!cards.value.length) status.value = 'error';
      return false;
    }
    const held = new Set([...cards.value, ...swiped].map((card) => card.userId));
    cards.value = [...cards.value, ...page.cards.filter((card) => !held.has(card.userId))];
    cursor.value = page.nextCursor ?? null;
    exhausted.value = page.exhausted;
    paused.value = page.paused;
    widened.value = page.widened?.distance || page.widened?.age ? page.widened : null;
    status.value = 'ready';
    return true;
  }

  async function requestPage(after: string | null): Promise<{ page: DeckPageFieldsFragment | null; error: CombinedError | null }> {
    if (options.theme) {
      const { data, error } = await exploreQuery.execute({
        variables: { theme: options.theme, first: PAGE_SIZE, after },
        cachePolicy: 'network-only',
      });
      return { page: data?.exploreDeck ?? null, error };
    }
    const { data, error } = await deckQuery.execute({ variables: { first: PAGE_SIZE, after }, cachePolicy: 'network-only' });
    return { page: data?.discoveryDeck ?? null, error };
  }

  async function refreshLimits() {
    const { data } = await limitsQuery.execute({ cachePolicy: 'network-only' });
    if (data) limits.value = data.swipeLimits;
  }

  /** First page and limits; also the retry after an error or a new location. */
  async function load() {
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

    const { data, error } = await swipeMutation.execute({ targetId: card.userId, action });
    if (data) {
      limits.value = data.swipe.limits;
      remember(card);
      const match = data.swipe.match;
      if (match) {
        options.onMatch?.({ matchId: match.matchId, conversationId: match.conversationId ?? null, isSuperLike: match.isSuperLike, card });
      }
      return;
    }

    const { code, extras } = operationFailure(error!);
    const resetsAt = typeof extras.resetsAt === 'string' ? extras.resetsAt : null;
    switch (code) {
      // DIS-27: swiped already (another tab); DIS-26: no longer a candidate. Either way the card stays gone.
      case 'ALREADY_SWIPED':
      case 'NOT_FOUND':
        return;
      case 'LIKE_LIMIT_REACHED':
        if (limits.value) limits.value = { ...limits.value, likesRemaining: 0, likesResetAt: resetsAt };
        limitReached.value = { kind: 'like', resetsAt };
        break;
      case 'SUPER_LIKE_LIMIT_REACHED':
        if (limits.value) {
          limits.value = { ...limits.value, superLikesRemaining: 0, superLikesResetAt: resetsAt ?? limits.value.superLikesResetAt };
        }
        limitReached.value = { kind: 'superLike', resetsAt };
        break;
      case 'PROFILE_PAUSED':
        paused.value = true;
        break;
      case 'RATE_LIMITED':
        failure.value = 'rateLimited';
        break;
      // DIS-38: the allowance counters are down; nothing was stored, so the card comes back for a later try.
      case 'TEMPORARILY_UNAVAILABLE':
        failure.value = 'temporarilyUnavailable';
        break;
      default:
        failure.value = code === 'NETWORK' ? 'network' : 'generic';
    }
    cards.value = [card, ...cards.value.filter((c) => c.userId !== card.userId)];
  }

  /** DIS-50: undo the last swipe and put that card back on top. */
  async function rewind(): Promise<'done' | 'entitlementRequired' | 'failed'> {
    failure.value = null;
    const { data, error } = await rewindMutation.execute({});
    if (!data) {
      const { code } = operationFailure(error!);
      if (code === 'ENTITLEMENT_REQUIRED') return 'entitlementRequired';
      failure.value = code === 'REWIND_NOT_ALLOWED' ? 'rewindNotAllowed' : code === 'NETWORK' ? 'network' : 'generic';
      void refreshLimits();
      return 'failed';
    }
    limits.value = data.rewind.limits;
    const targetId = data.rewind.swipe.targetId;
    const index = swiped.findIndex((card) => card.userId === targetId);
    if (index >= 0) {
      const [card] = swiped.splice(index, 1);
      cards.value = [card!, ...cards.value.filter((c) => c.userId !== targetId)];
    } else {
      // Swiped before this page load: the next deck request includes them again (DIS-50).
      await load();
    }
    return 'done';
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
    load,
    refreshLimits,
    canSwipe,
    swipe,
    rewind,
  };
}
