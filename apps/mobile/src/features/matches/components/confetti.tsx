import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { COLORS } from '@/shared/theme/colors';

const CONFETTI = [COLORS.like, COLORS.pass, COLORS.superlike, COLORS.gold, COLORS.white];
const PIECES = 36;

type Piece = {
  x: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  spin: number;
  sway: number;
};

function ConfettiPiece({
  piece,
  height,
  progress,
}: {
  piece: Piece;
  height: number;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: p === 0 || p === 1 ? 0 : 1,
      transform: [
        { translateX: piece.x + Math.sin(p * Math.PI * 3) * piece.sway },
        { translateY: -40 + p * (height + 80) },
        { rotate: `${p * piece.spin}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 0,
          width: piece.size,
          height: piece.size * 0.45,
          borderRadius: 2,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

function Falling({ piece, height }: { piece: Piece; height: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      piece.delay,
      withTiming(1, { duration: piece.duration, easing: Easing.in(Easing.quad) }),
    );
  }, []);
  return <ConfettiPiece piece={piece} height={height} progress={progress} />;
}

/** A one-shot shower of paper strips over the whole screen; ignores touches. */
export function Confetti() {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        x: Math.random() * width,
        size: 8 + Math.random() * 8,
        color: CONFETTI[i % CONFETTI.length],
        delay: Math.random() * 600,
        duration: 2200 + Math.random() * 1600,
        spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
        sway: 10 + Math.random() * 30,
      })),
    [width],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => (
        <Falling key={i} piece={piece} height={height} />
      ))}
    </View>
  );
}
