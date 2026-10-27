import { BOOST_RULES } from '@repo/core';
import { Zap } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';
import { COLORS } from '@/shared/theme/colors';

/** Mockup `.act.s`: the fifth round button under the deck. */
const SIZE = 46;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const BOOST_MS = BOOST_RULES.durationMinutes * 60 * 1000;
const SHADOW = {
  shadowColor: COLORS.shadow,
  shadowOpacity: 0.18,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
} as const;

/** DIS-106: the round lightning button; while a Boost runs, a ring counts down what is left of it. */
export function BoostButton({ msLeft, onPress }: { msLeft: number; onPress: () => void }) {
  const { t } = useTranslation();
  const running = msLeft > 0;
  const progress = Math.min(1, msLeft / BOOST_MS);
  return (
    <Pressable
      onPress={onPress}
      aria-label={t('discover.boost.button')}
      role="button"
      className="active:scale-95"
    >
      <View
        style={[{ width: SIZE, height: SIZE }, SHADOW]}
        className="items-center justify-center rounded-full bg-card"
      >
        {running ? (
          <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={COLORS.boost}
              strokeOpacity={0.15}
              strokeWidth={STROKE}
              fill="none"
            />
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={COLORS.boost}
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            />
          </Svg>
        ) : null}
        <Zap size={22} color={COLORS.boost} fill={COLORS.boost} />
      </View>
    </Pressable>
  );
}
