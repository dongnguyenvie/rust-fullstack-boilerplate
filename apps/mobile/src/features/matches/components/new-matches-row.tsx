import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, User } from 'lucide-react-native';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';
import { Skeleton } from '@/shared/ui/skeleton';
import { Text } from '@/shared/ui/text';

import { expiryOf, formatExpiry, type Expiry } from '../expiry';
import { useMinuteClock } from '../hooks/use-minute-clock';
import { likesCount } from '../format';
import { useMarkMatchSeen } from '../hooks/use-mark-match-seen';
import type { Match } from '../types';
import { COLORS, GRADIENTS } from '@/shared/theme/colors';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

/** Mockup `.nm`: 66 px photos with a 3 px countdown ring. */
const AVATAR = 66;
const RING = 3;
const RING_RADIUS = (AVATAR - RING) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Leads the row (mockup `.likes-tile`): who liked me, the count (MAT-26) on gold over the first blurred preview. */
function LikesYouTile({
  count,
  imageUrl,
  onPress,
}: {
  count: number | null;
  imageUrl?: string | null;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      className="w-[66px] items-center gap-1.5"
      onPress={onPress}
      aria-label={t('matches.likes.title')}
    >
      <View className="size-[66px] items-center justify-center overflow-hidden rounded-full">
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={12}
          />
        ) : null}
        <LinearGradient
          colors={GRADIENTS.gold}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { opacity: imageUrl ? 0.85 : 1 }]}
        />
        {count == null ? (
          <Heart size={22} color={COLORS.white} fill={COLORS.white} />
        ) : (
          <Text className="text-lg font-extrabold text-white">{likesCount(count)}</Text>
        )}
      </View>
      <Text className="text-[11px] font-bold" numberOfLines={1}>
        {t('matches.likes.tile')}
      </Text>
    </Pressable>
  );
}

/** MAT-67: the rose arc is the time left of the window; super-like matches keep their blue, the last hours turn red. */
function CountdownRing({ expiry, superLike }: { expiry: Expiry; superLike: boolean }) {
  const palette = useThemeColors();
  const color = expiry.soon ? COLORS.pass : superLike ? COLORS.superlike : COLORS.rose;
  const c = AVATAR / 2;
  return (
    <Svg
      width={AVATAR}
      height={AVATAR}
      style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      pointerEvents="none"
    >
      <Circle cx={c} cy={c} r={RING_RADIUS} stroke={palette.line} strokeWidth={RING} fill="none" />
      <Circle
        cx={c}
        cy={c}
        r={RING_RADIUS}
        stroke={color}
        strokeWidth={RING}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={RING_LENGTH * (1 - expiry.fraction)}
      />
    </Svg>
  );
}

function MatchAvatar({ match, now, onPress }: { match: Match; now: number; onPress: () => void }) {
  const { t } = useTranslation();
  const photo = match.other.photos?.[0]?.url;
  const markSeen = useMarkMatchSeen();
  const name = match.other.firstName ?? '';
  const expiry = expiryOf(match, now);
  const palette = useThemeColors();
  const picture = photo ? (
    <Image
      source={{ uri: photo }}
      style={{ width: '100%', height: '100%' }}
      contentFit="cover"
      transition={150}
    />
  ) : (
    <View className="flex-1 items-center justify-center">
      <User size={28} color={palette.muted} />
    </View>
  );
  return (
    <Pressable
      className="w-[66px] items-center gap-1.5"
      onPress={() => {
        if (match.isNew) markSeen(match.id);
        onPress();
      }}
      aria-label={
        expiry ? `${name}, ${t('matches.expiry.in', { time: formatExpiry(expiry.left, t) })}` : name
      }
    >
      {expiry ? (
        <View className="size-[66px] items-center justify-center">
          <View className="size-[60px] overflow-hidden rounded-full bg-muted">{picture}</View>
          <CountdownRing expiry={expiry} superLike={match.isSuperLike} />
        </View>
      ) : (
        <View
          className={`size-[66px] overflow-hidden rounded-full border-[3px] ${match.isSuperLike ? 'border-superlike' : 'border-ember-rose'} bg-muted`}
        >
          {picture}
        </View>
      )}
      {match.isNew ? (
        <View className="absolute right-0 top-0 size-4 rounded-full border-2 border-background bg-ember-rose" />
      ) : null}
      {match.other.recentlyActive ? (
        <View
          className="absolute right-0.5 top-[48px] size-3.5 rounded-full border-2 border-background bg-like"
          aria-label={t('profileCard.recentlyActive')}
        />
      ) : null}
      {expiry?.soon ? (
        <Text className="text-[11px] font-bold text-pass" numberOfLines={1}>
          {t('matches.expiry.soon')}
        </Text>
      ) : (
        <Text className="text-[11px] font-bold" numberOfLines={1}>
          {name}
        </Text>
      )}
    </Pressable>
  );
}

type Item = { kind: 'likes' } | { kind: 'match'; match: Match } | { kind: 'skeleton'; key: number };

/** MAT-20 "New matches": a horizontal row of photos, newest first, led by the likes-you tile. */
export function NewMatchesRow({
  matches,
  loading,
  likes,
  onLikes,
  onMatch,
  onEndReached,
}: {
  matches: Match[];
  loading: boolean;
  likes: { count: number; imageUrl?: string | null } | null;
  onLikes: () => void;
  onMatch: (match: Match) => void;
  onEndReached: () => void;
}) {
  // MAT-67: one clock for the whole row, only while some match counts down.
  const now = useMinuteClock(matches.some((m) => !!m.expiresAt));
  const items: Item[] = [
    { kind: 'likes' },
    ...(loading
      ? [0, 1, 2, 3].map((key) => ({ kind: 'skeleton' as const, key }))
      : matches.map((match) => ({ kind: 'match' as const, match }))),
  ];
  return (
    <FlatList
      horizontal
      data={items}
      extraData={now}
      keyExtractor={(item) =>
        item.kind === 'match' ? item.match.id : item.kind === 'skeleton' ? `s${item.key}` : 'likes'
      }
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-3 px-[18px]"
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => {
        if (item.kind === 'likes')
          return <LikesYouTile count={likes?.count ?? null} imageUrl={likes?.imageUrl} onPress={onLikes} />;
        if (item.kind === 'skeleton')
          return (
            <View className="w-[66px] items-center gap-1.5">
              <Skeleton className="size-[66px] rounded-full" />
              <Skeleton className="h-3 w-12" />
            </View>
          );
        return <MatchAvatar match={item.match} now={now} onPress={() => onMatch(item.match)} />;
      }}
    />
  );
}
