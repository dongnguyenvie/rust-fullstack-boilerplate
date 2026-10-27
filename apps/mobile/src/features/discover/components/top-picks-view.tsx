import { useFocusEffect, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Crown, Lock, PauseCircle, Sparkles, User } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ReportContext } from '@repo/core';
import { Skeleton } from '@/shared/ui/skeleton';
import { Text } from '@/shared/ui/text';
import { useMyProfile } from '@/features/profile';
import { nameAge } from '@/features/profile-card';
import { onMemberBlocked, useSafetyFlow } from '@/features/safety';
import { errorMessage } from '@/core/graphql';
import { DeckProfileSheet } from './deck-profile-sheet';

import { LimitSheet, type LimitKind } from './limit-sheet';
import { useToast } from '@/shared/components/toast';
import { formatCountdown, useCountdown } from '../hooks/use-countdown';
import type { Direction } from '../hooks/use-deck';
import type { DeckCard } from '../types';
import { useTopPicks, type TopPicks } from '../hooks/use-top-picks';
import { LoadError } from '@/shared/components/load-error';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { COLORS } from '@/shared/theme/colors';

/** Two columns, portrait tiles (as the likes-you grid). */
const TILE = 'aspect-[3/4] w-[48%] overflow-hidden rounded-card bg-muted';
/** Wait for the full-profile sheet to slide away before the next sheet opens. */
const SHEET_CLOSE_MS = 250;

/** DIS-133: today's Top Picks grid under the Discover segments. */
export function TopPicksView() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const picks = useTopPicks();
  const { profile } = useMyProfile();
  const [opened, setOpened] = useState<DeckCard | null>(null);
  const [limit, setLimit] = useState<{ kind: LimitKind; resetsAt?: string | null } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const left = useCountdown(picks.data?.refreshesAt, () => void picks.refresh());

  useFocusEffect(
    useCallback(() => {
      void picks.refresh();
    }, [picks.refresh]),
  );
  useEffect(() => onMemberBlocked(({ userId }) => picks.remove(userId)), [picks.remove]);
  const safety = useSafetyFlow();

  const toPaywall = () => router.push(routes.paywall('top_picks', 'GOLD'));

  async function swipe(card: DeckCard, direction: Direction) {
    setOpened(null);
    const result = await picks.swipe(card, direction);
    if (result.ok) return;
    const { error } = result;
    if (error.code === 'LIKE_LIMIT_REACHED') setLimit({ kind: 'likes', resetsAt: error.resetsAt });
    else if (error.code === 'SUPER_LIKE_LIMIT_REACHED')
      setLimit({ kind: 'superLikes', resetsAt: error.resetsAt });
    else if (error.code !== 'ALREADY_SWIPED' && error.code !== 'NOT_FOUND')
      toast.show(errorMessage(t, 'discover', error));
  }

  function fromSheet(card: DeckCard, action: 'block' | 'report') {
    setOpened(null);
    const target = { userId: card.userId, name: card.firstName ?? '', context: ReportContext.PROFILE };
    setTimeout(
      () => (action === 'block' ? safety.askBlock(target) : safety.askReport(target)),
      SHEET_CLOSE_MS,
    );
  }

  async function pullToRefresh() {
    setRefreshing(true);
    await picks.refresh();
    setRefreshing(false);
  }

  const data = picks.data;
  let body;
  if (picks.status === 'loading') body = <PicksSkeleton />;
  else if (picks.status === 'error' || !data) {
    body = (
      <LoadError
        className="flex-1"
        title={t('discover.loadError')}
        error={picks.error}
        ns={null}
        onRetry={() => void picks.refresh()}
      />
    );
  } else if (data.paused) {
    body = (
      <PicksState
        icon={<PauseCircle size={40} color={colors.primary} />}
        title={t('discover.paused.title')}
        body={t('discover.paused.body')}
      />
    );
  } else if (data.total === 0) {
    body = (
      <PicksState
        icon={<Sparkles size={40} color={colors.primary} />}
        title={t('discover.topPicks.empty.title')}
        body={t('discover.topPicks.empty.body', { time: formatCountdown(left) })}
      />
    );
  } else {
    body = (
      <PicksGrid data={data} myInterests={profile?.interests ?? []} onOpen={setOpened} onLocked={toPaywall} />
    );
  }

  return (
    <View className="flex-1">
      <ScrollView
        contentContainerClassName="gap-3 px-4 pb-8"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} tintColor={colors.primary} />
        }
      >
        <View className="gap-1 pt-1">
          <Text className="text-muted-foreground">{t('discover.topPicks.subtitle')}</Text>
          {data && !data.paused && left > 0 ? (
            <Text className="text-sm font-semibold text-primary">
              {t('discover.topPicks.refreshesIn', { time: formatCountdown(left) })}
            </Text>
          ) : null}
        </View>
        {data && !data.unlocked && data.locked.length > 0 ? (
          <Pressable className="flex-row items-center gap-3 rounded-card bg-accent p-4" onPress={toPaywall}>
            <Crown size={24} color={colors.primary} />
            <View className="flex-1">
              <Text className="font-bold text-primary">
                {t('discover.topPicks.unlock.title', { count: data.total })}
              </Text>
              <Text className="text-sm text-muted-foreground">{t('discover.topPicks.unlock.body')}</Text>
            </View>
          </Pressable>
        ) : null}
        {body}
      </ScrollView>
      <DeckProfileSheet
        card={opened}
        onClose={() => setOpened(null)}
        onSwipe={(direction) => opened && void swipe(opened, direction)}
        onReport={(card) => fromSheet(card, 'report')}
        onBlock={(card) => fromSheet(card, 'block')}
        superLikesRemaining={
          picks.limits?.superLikesRemaining == null
            ? null
            : picks.limits.superLikesRemaining + picks.limits.superLikesBalance
        }
      />
      {safety.element}
      <LimitSheet
        kind={limit?.kind ?? null}
        resetsAt={limit?.resetsAt}
        onClose={() => setLimit(null)}
        onReset={() => {
          setLimit(null);
          void picks.refresh();
        }}
      />
    </View>
  );
}

function PicksGrid({
  data,
  myInterests,
  onOpen,
  onLocked,
}: {
  data: TopPicks;
  myInterests: string[];
  onOpen: (card: DeckCard) => void;
  onLocked: () => void;
}) {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {data.cards.map((card) => (
        <PickTile key={card.userId} card={card} myInterests={myInterests} onPress={() => onOpen(card)} />
      ))}
      {data.locked.map((tile, i) => (
        <LockedTile key={`locked-${i}`} imageUrl={tile.imageUrl ?? null} onPress={onLocked} />
      ))}
    </View>
  );
}

/** A full pick: main photo, name and age, and an interest (one we share first). */
function PickTile({
  card,
  myInterests,
  onPress,
}: {
  card: DeckCard;
  myInterests: string[];
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const photo = card.photos[0]?.url;
  const interest = card.interests.find((i) => myInterests.includes(i)) ?? card.interests[0];
  return (
    <Pressable className={TILE} onPress={onPress} aria-label={nameAge(card)}>
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View className="flex-1 items-center justify-center bg-accent">
          <User size={40} color={colors.primary} />
        </View>
      )}
      <View className="absolute inset-x-0 bottom-0 gap-1 bg-black/40 px-3 py-2">
        <Text className="font-bold text-white" numberOfLines={1}>
          {nameAge(card)}
        </Text>
        {interest ? (
          <View className="self-start rounded-full bg-white/25 px-2 py-0.5">
            <Text className="text-xs text-white" numberOfLines={1}>
              {t(`profile.interests.${interest}`, { defaultValue: interest })}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** DIS-124: a server-blurred pick; tapping it opens the Gold paywall. */
function LockedTile({ imageUrl, onPress }: { imageUrl: string | null; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable className={TILE} onPress={onPress} aria-label={t('discover.topPicks.locked')}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <View className="flex-1 bg-accent" />
      )}
      <View className="absolute inset-0 items-center justify-center">
        <View className="size-12 items-center justify-center rounded-full bg-black/40">
          <Lock size={22} color={COLORS.white} />
        </View>
      </View>
    </Pressable>
  );
}

function PicksState({
  icon,
  title,
  body,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <View className="items-center gap-3 px-6 pt-16">
      <View className="size-20 items-center justify-center rounded-full bg-accent">{icon}</View>
      <Text className="text-center text-xl font-extrabold">{title}</Text>
      {body ? <Text className="text-center text-muted-foreground">{body}</Text> : null}
      {children}
    </View>
  );
}

function PicksSkeleton() {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="aspect-[3/4] w-[48%] rounded-card" />
      ))}
    </View>
  );
}
