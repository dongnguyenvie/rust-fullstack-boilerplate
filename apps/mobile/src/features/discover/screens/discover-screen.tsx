import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronLeft, Plane, SlidersHorizontal, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type ExploreThemeKey, ReportContext } from '@repo/core';
import { Text } from '@/shared/ui/text';
import { celebrate } from '@/features/matches';

import { onMemberBlocked, useSafetyFlow } from '@/features/safety';
import { errorMessage } from '@/core/graphql';
import { ActionBar } from '../components/action-bar';
import { BoostButton } from '../components/boost-button';
import { BoostSheet, type BoostSheetMode } from '../components/boost-sheet';
import { Deck } from '../components/deck';
import { DeckProfileSheet } from '../components/deck-profile-sheet';
import { LoadError } from '@/shared/components/load-error';
import { DeckExhausted, DeckLocationRequired, DeckPaused, DeckSkeleton } from '../components/deck-states';
import { DiscoverSegments, type DiscoverSegment } from '../components/discover-segments';

import { ExploreView } from '../components/explore-view';
import { LimitSheet, type LimitKind } from '../components/limit-sheet';
import { PassportChip } from '../components/passport-chip';
import type { SwipeCardHandle } from '../components/swipe-card';
import { useToast } from '@/shared/components/toast';
import { TopPicksView } from '../components/top-picks-view';
import { useBoost } from '../hooks/use-boost';
import { useCountdown } from '../hooks/use-countdown';
import { useDeck, type DeckError as DeckErrorInfo, type Direction, type SwipeMatch } from '../hooks/use-deck';
import type { DeckCard } from '../types';
import { usePassport } from '../hooks/use-passport';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

/** Wait for the full-profile sheet to slide away before the card flies out behind it. */
const SHEET_CLOSE_MS = 250;

/**
 * Discover tab: the swipe deck (DIS-10..13), swipes (DIS-25..29), limits (DIS-30..43), rewind (DIS-50),
 * Boost (DIS-106), Passport (DIS-116) and the For you / Top Picks / Explore segments (DIS-133).
 * With `theme` it is one Explore deck (DIS-131): a back button and the theme title, no segments, Boost or Passport.
 */
export function DiscoverScreen({ theme }: { theme?: ExploreThemeKey }) {
  const { t } = useTranslation();
  const [segment, setSegment] = useState<DiscoverSegment>('deck');
  const router = useRouter();
  const palette = useThemeColors();
  const toast = useToast();
  const topRef = useRef<SwipeCardHandle>(null);
  const [limit, setLimit] = useState<{ kind: LimitKind; resetsAt?: string | null } | null>(null);
  const [opened, setOpened] = useState<DeckCard | null>(null);

  // DIS-28: a like that made a match opens "It's a match" (MAT-11).
  const onMatch = useCallback((match: SwipeMatch) => celebrate(match), []);
  const onLimit = useCallback(
    (error: DeckErrorInfo) =>
      setLimit({
        kind: error.code === 'LIKE_LIMIT_REACHED' ? 'likes' : 'superLikes',
        resetsAt: error.resetsAt,
      }),
    [],
  );
  const onFailed = useCallback((error: DeckErrorInfo) => toast.show(errorMessage(t, 'discover', error)), [t]);

  const deck = useDeck({ onMatch, onLimit, onFailed, theme });
  const { limits, status, cards } = deck;

  // DIS-106: the Boost button, its countdown ring and sheets; the summary shows once a Boost ended.
  const boost = useBoost();
  const [boostSheet, setBoostSheet] = useState<BoostSheetMode | null>(null);
  const boostLeft = useCountdown(boost.boost?.active?.endsAt, () => void boost.reload());
  const boostMode: BoostSheetMode | null =
    boostSheet ?? (boost.boost?.summary && !theme && !limit && !opened ? 'summary' : null);
  function onBoostPress() {
    const b = boost.boost;
    if (!b) return;
    if (boostLeft > 0) return setBoostSheet('running');
    if (b.remaining > 0) return setBoostSheet('confirm');
    // Free members go straight to the paywall; paid ones learn when the next Boost arrives.
    if (b.monthlyAllowance === 0) return router.push(routes.paywall('boost', 'PLUS'));
    setBoostSheet('none');
  }
  async function activateBoost() {
    const result = await boost.activate();
    setBoostSheet(null);
    if (result.ok) return;
    if (result.error.code === 'NO_BOOSTS_LEFT') return setBoostSheet('none');
    toast.show(errorMessage(t, 'discover.boost', result.error));
  }

  // DIS-116: the location chip; a new passport city (or home) reloads the deck when the picker closes.
  const passport = usePassport();
  const placeId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!passport.passport) return;
    const id = passport.passport.active?.id ?? null;
    if (placeId.current !== undefined && placeId.current !== id) deck.reload();
    placeId.current = id;
  }, [passport.passport, deck.reload]);
  function onPassportPress() {
    if (passport.passport && !passport.passport.canUsePassport && !passport.passport.active) {
      return router.push(routes.paywall('passport', 'PLUS'));
    }
    router.push(routes.passport);
  }

  // SAF-3: a member blocked or reported anywhere leaves the deck at once.
  useEffect(() => onMemberBlocked(({ userId }) => deck.remove(userId)), [deck.remove]);
  const safety = useSafetyFlow();
  /** From the full profile: close it first, then the block confirm or the report sheet. */
  function fromSheet(card: DeckCard, action: 'block' | 'report') {
    setOpened(null);
    const target = { userId: card.userId, name: card.firstName ?? '', context: ReportContext.PROFILE };
    setTimeout(
      () => (action === 'block' ? safety.askBlock(target) : safety.askReport(target)),
      SHEET_CLOSE_MS,
    );
  }

  // Refused before the card leaves: no likes or super likes left (DIS-31, DIS-41).
  const blocked = useSharedValue<Record<Direction, boolean>>({ left: false, right: false, up: false });
  useEffect(() => {
    blocked.value = {
      left: false,
      right: limits?.likesRemaining === 0,
      up: limits?.superLikesRemaining === 0 && limits?.superLikesBalance === 0,
    };
  }, [limits?.likesRemaining, limits?.superLikesRemaining, limits?.superLikesBalance]);

  // Back from discovery settings or the profile tab: retry a deck that had nothing to show.
  const statusRef = useRef(status);
  statusRef.current = status;
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      // The first focus is the mount, which already loads.
      if (!focused.current) return void (focused.current = true);
      const s = statusRef.current;
      if (s === 'exhausted' || s === 'paused' || s === 'error') deck.reload();
      else void deck.refreshLimits();
      void boost.reload();
      void passport.reload();
    }, [deck.reload, deck.refreshLimits, boost.reload, passport.reload]),
  );

  const onBlocked = useCallback(
    (direction: Direction) => {
      if (direction === 'right') setLimit({ kind: 'likes', resetsAt: limits?.likesResetAt });
      if (direction === 'up') setLimit({ kind: 'superLikes', resetsAt: limits?.superLikesResetAt });
    },
    [limits],
  );

  async function rewind() {
    // DIS-51: free members get the upgrade pitch; a paid member with nothing to undo just hears so.
    if (!limits?.canRewind) {
      if (limits?.likesRemaining === null) return toast.show(t('discover.nothingToRewind'));
      return setLimit({ kind: 'rewind' });
    }
    const result = await deck.rewind();
    if (result.ok) return;
    if (result.error.code === 'ENTITLEMENT_REQUIRED') setLimit({ kind: 'rewind' });
    else toast.show(errorMessage(t, 'discover', result.error));
  }

  function swipeFromSheet(direction: Direction) {
    setOpened(null);
    setTimeout(() => topRef.current?.fling(direction), SHEET_CLOSE_MS);
  }

  const showDeck = status === 'ready' && cards.length > 0;
  const widened = deck.widened && (deck.widened.distance || deck.widened.age);

  let body;
  if (status === 'locationRequired') body = <DeckLocationRequired onSaved={deck.reload} />;
  else if (status === 'paused') body = <DeckPaused />;
  else if (status === 'exhausted') body = <DeckExhausted onRetry={deck.reload} />;
  else if (status === 'error')
    body = (
      <LoadError
        className="flex-1"
        title={t('discover.loadError')}
        error={deck.error}
        ns={null}
        onRetry={deck.reload}
      />
    );
  else if (!showDeck) body = <DeckSkeleton />;
  else {
    body = (
      <Deck
        topRef={topRef}
        cards={cards}
        returning={deck.returning}
        blocked={blocked}
        onSwiped={deck.swipe}
        onBlocked={onBlocked}
        onOpen={setOpened}
      />
    );
  }

  const onDeck = segment === 'deck';
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {theme ? (
        <View className="flex-row items-center gap-2 px-3 pb-2 pt-3">
          <Pressable
            className="size-10 items-center justify-center"
            onPress={() => router.back()}
            aria-label={t('common.back')}
            hitSlop={8}
          >
            <ChevronLeft size={26} color={palette.ink} />
          </Pressable>
          <Text className="flex-1 font-display text-2xl" numberOfLines={1}>
            {t(`discover.explore.themes.${theme}.title`)}
          </Text>
        </View>
      ) : (
        // Mockup section 04: discovery settings, the segment switch, then Passport.
        <View className="flex-row items-center justify-between gap-2 px-[18px] py-2">
          <Pressable
            className="size-[38px] items-center justify-center rounded-full border border-border bg-card"
            onPress={() => router.push(routes.discoverySettings)}
            aria-label={t('discover.settings')}
            hitSlop={6}
          >
            <SlidersHorizontal size={18} color={palette.ink2} />
          </Pressable>
          <DiscoverSegments value={segment} onChange={setSegment} />
          {onDeck ? (
            <PassportChip place={passport.passport?.active} onPress={onPassportPress} />
          ) : (
            <View className="size-[38px]" />
          )}
        </View>
      )}
      {segment === 'picks' ? <TopPicksView /> : null}
      {segment === 'explore' ? <ExploreView /> : null}
      {onDeck && !theme && passport.passport?.active ? (
        <Pressable
          className="mb-1 flex-row items-center gap-1.5 self-center rounded-full bg-accent px-3 py-1"
          onPress={onPassportPress}
        >
          <Plane size={13} color={palette.accent} />
          <Text className="text-xs font-bold text-accent-foreground" numberOfLines={1}>
            {passport.passport.active.name}
          </Text>
        </Pressable>
      ) : null}
      {onDeck && widened && showDeck ? (
        <View className="mx-4 mb-2 flex-row items-center gap-2 rounded-full bg-accent px-4 py-2">
          <Sparkles size={16} color={palette.accent} />
          <Text className="flex-1 text-sm text-accent-foreground">{t('discover.widened')}</Text>
        </View>
      ) : null}
      {onDeck ? <View className="flex-1 px-3.5 pt-1.5">{body}</View> : null}
      {onDeck && (showDeck || status === 'loading') ? (
        <View className="pb-3 pt-4">
          <ActionBar
            onSwipe={(direction) => topRef.current?.fling(direction)}
            onRewind={rewind}
            superLikesRemaining={
              limits?.superLikesRemaining == null
                ? null
                : limits.superLikesRemaining + limits.superLikesBalance
            }
            rewinding={deck.rewinding}
            disabled={!showDeck}
            boost={!theme ? <BoostButton msLeft={boostLeft} onPress={onBoostPress} /> : undefined}
          />
        </View>
      ) : null}
      <DeckProfileSheet
        card={opened}
        onClose={() => setOpened(null)}
        onSwipe={swipeFromSheet}
        onReport={(card) => fromSheet(card, 'report')}
        onBlock={(card) => fromSheet(card, 'block')}
        superLikesRemaining={
          limits?.superLikesRemaining == null ? null : limits.superLikesRemaining + limits.superLikesBalance
        }
      />
      {safety.element}
      <BoostSheet
        mode={boostMode}
        boost={boost.boost}
        msLeft={boostLeft}
        activating={boost.pending}
        onActivate={activateBoost}
        onDismissSummary={() => {
          setBoostSheet(null);
          void boost.dismissSummary();
        }}
        onClose={() => setBoostSheet(null)}
      />
      <LimitSheet
        kind={limit?.kind ?? null}
        resetsAt={limit?.resetsAt}
        onClose={() => setLimit(null)}
        onReset={() => {
          setLimit(null);
          void deck.refreshLimits();
        }}
      />
    </SafeAreaView>
  );
}
