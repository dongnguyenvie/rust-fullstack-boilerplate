import { Heart, RotateCcw, Star, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';

import { cn } from '@/shared/utils/cn';
import type { Direction } from '../hooks/use-deck';
import { COLORS } from '@/shared/theme/colors';

/** Mockup `.act.s` / `.act.l`: 46 and 62 px. */
const SMALL = 46;
const LARGE = 62;
const SHADOW = {
  shadowColor: COLORS.shadow,
  shadowOpacity: 0.18,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
} as const;

/** One round white (dark: surface) button with a semantic-coloured icon. */
function RoundAction({
  size,
  label,
  onPress,
  disabled,
  children,
}: {
  size: 'sm' | 'lg';
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const side = size === 'lg' ? LARGE : SMALL;
  return (
    <Pressable
      className={cn(
        'items-center justify-center rounded-full bg-card active:scale-95',
        disabled && 'opacity-50',
      )}
      style={[{ width: side, height: side }, SHADOW]}
      onPress={onPress}
      disabled={disabled}
      role="button"
      accessibilityLabel={label}
    >
      {children}
    </Pressable>
  );
}

/**
 * Round buttons under the deck (mockup section 04): rewind (gold), pass (large), super like with
 * what is left today, like (large), then `boost` when given (the Boost button with its countdown ring).
 */
export function ActionBar({
  onSwipe,
  onRewind,
  superLikesRemaining,
  rewinding,
  disabled,
  showRewind = true,
  boost,
}: {
  onSwipe: (direction: Direction) => void;
  onRewind?: () => void;
  /** `null` = unlimited (DIS-36), `undefined` = not loaded yet. */
  superLikesRemaining?: number | null;
  rewinding?: boolean;
  disabled?: boolean;
  showRewind?: boolean;
  boost?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center justify-center gap-3.5">
      {showRewind ? (
        <RoundAction size="sm" onPress={onRewind} disabled={rewinding} label={t('discover.rewind')}>
          {rewinding ? (
            <ActivityIndicator color={COLORS.gold} />
          ) : (
            <RotateCcw size={22} color={COLORS.gold} strokeWidth={2.6} />
          )}
        </RoundAction>
      ) : null}
      <RoundAction size="lg" onPress={() => onSwipe('left')} disabled={disabled} label={t('discover.pass')}>
        <X size={30} color={COLORS.pass} strokeWidth={3} />
      </RoundAction>
      <View>
        <RoundAction
          size="sm"
          onPress={() => onSwipe('up')}
          disabled={disabled}
          label={t('discover.superLike')}
        >
          <Star
            size={22}
            color={COLORS.superlike}
            fill={superLikesRemaining === 0 ? 'transparent' : COLORS.superlike}
          />
        </RoundAction>
        {superLikesRemaining != null ? (
          <View
            className="absolute -right-1 -top-1 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-superlike px-1"
            aria-label={t('discover.superLikesLeft', { count: superLikesRemaining })}
          >
            <Text className="text-[10px] font-extrabold text-white">{superLikesRemaining}</Text>
          </View>
        ) : null}
      </View>
      <RoundAction size="lg" onPress={() => onSwipe('right')} disabled={disabled} label={t('discover.like')}>
        <Heart size={30} color={COLORS.like} fill={COLORS.like} />
      </RoundAction>
      {boost}
    </View>
  );
}
