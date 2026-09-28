import { BOOST_RULES } from '@repo/core';
import { Zap } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';

const SIZE = 44;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const BOOST_MS = BOOST_RULES.durationMinutes * 60 * 1000;
const PURPLE = '#7444C0';

/** DIS-106: the lightning button; while a Boost runs, a ring counts down what is left of it. */
export function BoostButton({ msLeft, onPress }: { msLeft: number; onPress: () => void }) {
  const { t } = useTranslation();
  const running = msLeft > 0;
  const progress = Math.min(1, msLeft / BOOST_MS);
  return (
    <Pressable onPress={onPress} aria-label={t('discover.boost.button')} hitSlop={8}>
      <View style={{ width: SIZE, height: SIZE }} className="items-center justify-center">
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={PURPLE} strokeOpacity={0.15} strokeWidth={STROKE} fill="none" />
          {running ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={PURPLE}
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            />
          ) : null}
        </Svg>
        <Zap size={22} color={PURPLE} fill={running ? PURPLE : 'transparent'} />
      </View>
    </Pressable>
  );
}
