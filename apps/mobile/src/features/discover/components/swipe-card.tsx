import * as Haptics from 'expo-haptics';
import { Star } from 'lucide-react-native';
import { useImperativeHandle, useLayoutEffect, useMemo, type Ref } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { Text } from '@/shared/ui/text';
import { ProfileCard } from '@/features/profile-card';
import { cn } from '@/shared/utils/cn';
import type { Direction } from '../hooks/use-deck';
import type { DeckCard } from '../types';
import { ignoreError } from '@/core/observability';
import { COLORS } from '@/shared/theme/colors';

const SPRING = { damping: 18, stiffness: 180 };
const FLY_MS = 260;
/** A release past this share of the width (or height, upwards) commits the swipe. */
const DISTANCE = 0.28;
const VELOCITY = 900;
const MAX_ROTATION = 12;

export type SwipeCardHandle = {
  /** Animate the card out as a gesture would (action buttons, full profile). */
  fling: (direction: Direction) => void;
};

const haptic = () =>
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignoreError('no haptics on this device'));

function Stamp({
  label,
  className,
  color,
  style,
}: {
  label: string;
  className: string;
  color: string;
  style: object;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      className={cn('absolute rounded-[10px] border-[3px] px-3 py-1.5', className)}
      style={[{ borderColor: color }, style]}
    >
      <Text className="text-[28px] font-extrabold leading-8 tracking-widest" style={{ color }}>
        {label}
      </Text>
    </Animated.View>
  );
}

/**
 * The top card of the deck: drag right to like, left to pass, up to super like.
 * Rotation follows the drag, COLORS.like / NOPE / SUPER COLORS.like stamps fade in, a release short of
 * the threshold springs back. `progress` (0–1) drives the cards behind it.
 */
export function SwipeCard({
  ref,
  card,
  progress,
  blocked,
  enterFrom,
  onSwiped,
  onBlocked,
  onOpen,
}: {
  ref?: Ref<SwipeCardHandle>;
  card: DeckCard;
  progress: SharedValue<number>;
  /** Directions refused before the card leaves (no likes or super likes left). */
  blocked: SharedValue<Record<Direction, boolean>>;
  /** A card put back (rewind, failed swipe) slides in from the side it left by. */
  enterFrom?: Direction;
  onSwiped: (direction: Direction) => void;
  onBlocked: (direction: Direction) => void;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const start = offscreen(enterFrom, width, height);
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const leaving = useSharedValue(false);

  // Before paint, so the cards behind do not flash at the old card's progress.
  useLayoutEffect(() => {
    x.value = withSpring(0, SPRING);
    y.value = withSpring(0, SPRING);
    progress.value = 0;
  }, []);

  const flyOut = (direction: Direction) => {
    'worklet';
    leaving.value = true;
    const target = offscreen(direction, width, height);
    scheduleOnRN(haptic);
    progress.value = withTiming(1, { duration: FLY_MS });
    x.value = withTiming(target.x, { duration: FLY_MS });
    y.value = withTiming(target.y, { duration: FLY_MS }, (finished) => {
      if (finished) scheduleOnRN(onSwiped, direction);
    });
  };

  useImperativeHandle(ref, () => ({
    fling: (direction) => {
      if (leaving.value) return;
      if (blocked.value[direction]) return onBlocked(direction);
      scheduleOnUI(flyOut, direction);
    },
  }));

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(8)
        .onUpdate((event) => {
          if (leaving.value) return;
          x.value = event.translationX;
          y.value = event.translationY;
          progress.value = Math.min(
            1,
            Math.hypot(event.translationX, event.translationY) / (width * DISTANCE),
          );
        })
        .onEnd((event) => {
          if (leaving.value) return;
          const up = -event.translationY > Math.abs(event.translationX);
          let direction: Direction | null = null;
          if (up && (-event.translationY > height * DISTANCE * 0.6 || -event.velocityY > VELOCITY))
            direction = 'up';
          else if (
            !up &&
            (Math.abs(event.translationX) > width * DISTANCE || Math.abs(event.velocityX) > VELOCITY)
          ) {
            direction = event.translationX > 0 ? 'right' : 'left';
          }
          if (direction && !blocked.value[direction]) return flyOut(direction);
          if (direction) scheduleOnRN(onBlocked, direction);
          x.value = withSpring(0, SPRING);
          y.value = withSpring(0, SPRING);
          progress.value = withSpring(0, SPRING);
        }),
    [width, height, onSwiped, onBlocked],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      {
        rotate: `${interpolate(x.value, [-width / 2, 0, width / 2], [-MAX_ROTATION, 0, MAX_ROTATION], Extrapolation.CLAMP)}deg`,
      },
    ],
  }));
  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, width * DISTANCE], [0, 1], Extrapolation.CLAMP),
    transform: [{ rotate: '-14deg' }],
  }));
  const nopeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-width * DISTANCE, 0], [1, 0], Extrapolation.CLAMP),
    transform: [{ rotate: '14deg' }],
  }));
  const superStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(-y.value, [0, height * DISTANCE * 0.6], [0, 1], Extrapolation.CLAMP) *
      (Math.abs(x.value) < -y.value ? 1 : 0),
    transform: [{ rotate: '-8deg' }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View className="absolute inset-0" style={cardStyle}>
        <ProfileCard profile={card} onOpen={onOpen} className="aspect-auto h-full" />
        {card.superLikedYou ? (
          <View
            pointerEvents="none"
            className="absolute left-3 top-6 flex-row items-center gap-1 rounded-full bg-superlike px-3 py-1"
          >
            <Star size={14} color={COLORS.white} fill={COLORS.white} />
            <Text className="text-sm font-bold text-white">{t('discover.superLikedYou')}</Text>
          </View>
        ) : null}
        <Stamp
          label={t('discover.stamps.like')}
          className="left-[18px] top-[46px]"
          color={COLORS.like}
          style={likeStyle}
        />
        <Stamp
          label={t('discover.stamps.nope')}
          className="right-[18px] top-[46px]"
          color={COLORS.pass}
          style={nopeStyle}
        />
        <Stamp
          label={t('discover.stamps.superLike')}
          className="bottom-40 self-center"
          color={COLORS.superlike}
          style={superStyle}
        />
      </Animated.View>
    </GestureDetector>
  );
}

function offscreen(direction: Direction | undefined, width: number, height: number) {
  'worklet';
  if (direction === 'right') return { x: width * 1.5, y: 0 };
  if (direction === 'left') return { x: -width * 1.5, y: 0 };
  if (direction === 'up') return { x: 0, y: -height * 1.2 };
  return { x: 0, y: 0 };
}

/** A card behind the top one: smaller and lower, growing as the top card is dragged away. */
export function BackCard({
  card,
  depth,
  progress,
}: {
  card: DeckCard;
  depth: number;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const step = depth - progress.value;
    return { transform: [{ scale: 1 - step * 0.04 }, { translateY: step * 14 }] };
  });
  return (
    <Animated.View pointerEvents="none" className="absolute inset-0" style={style}>
      <ProfileCard profile={card} className="aspect-auto h-full" />
    </Animated.View>
  );
}
