import { useEffect, useMemo, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const THUMB = 28;

type Props = {
  min: number;
  max: number;
  /** One value for a plain slider, two for a range. */
  values: number[];
  /** While dragging, for the live label. */
  onChange: (values: number[]) => void;
  /** On release; the screen saves here. */
  onCommit: (values: number[]) => void;
  label: string;
};

function Thumb({
  x,
  lower,
  upper,
  onMove,
  onEnd,
  label,
}: {
  x: SharedValue<number>;
  lower: SharedValue<number>;
  upper: SharedValue<number>;
  onMove: () => void;
  onEnd: () => void;
  label: string;
}) {
  const start = useSharedValue(0);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ top: 12, bottom: 12, left: 12, right: 12 })
        .onStart(() => {
          start.value = x.value;
        })
        .onUpdate((event) => {
          x.value = Math.min(upper.value, Math.max(lower.value, start.value + event.translationX));
          scheduleOnRN(onMove);
        })
        .onEnd(() => {
          scheduleOnRN(onEnd);
        }),
    [onMove, onEnd],
  );
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        className="absolute top-0 rounded-full border-2 border-primary bg-white shadow shadow-black/20"
        style={[{ width: THUMB, height: THUMB }, style]}
        accessibilityRole="adjustable"
        aria-label={label}
      />
    </GestureDetector>
  );
}

/** Slider with one or two thumbs over integer steps between `min` and `max`. */
export function RangeSlider({ min, max, values, onChange, onCommit, label }: Props) {
  const [width, setWidth] = useState(0);
  const track = Math.max(0, width - THUMB);
  const toPx = (value: number) => (max === min ? 0 : ((value - min) / (max - min)) * track);
  const toValue = (px: number) => Math.round(min + (track === 0 ? 0 : px / track) * (max - min));
  const range = values.length === 2;

  const low = useSharedValue(toPx(range ? values[0]! : min));
  const high = useSharedValue(toPx(range ? values[1]! : values[0]!));
  const zero = useSharedValue(0);
  const end = useSharedValue(track);

  const dragging = useRef(false);

  // Follow outside changes (first load, layout) when no thumb is held.
  useEffect(() => {
    end.value = track;
    if (dragging.current) return;
    if (range) low.value = toPx(values[0]!);
    high.value = toPx(range ? values[1]! : values[0]!);
  }, [track, values.join(',')]);

  // Latest callbacks behind stable handlers, so a parent re-render mid-drag does not rebuild the gestures.
  const latest = useRef({ onChange, onCommit, read: () => [0] });
  latest.current = {
    onChange,
    onCommit,
    read: () => (range ? [toValue(low.value), toValue(high.value)] : [toValue(high.value)]),
  };
  const handlers = useMemo(
    () => ({
      move: () => {
        dragging.current = true;
        latest.current.onChange(latest.current.read());
      },
      end: () => {
        dragging.current = false;
        latest.current.onCommit(latest.current.read());
      },
    }),
    [],
  );

  const fill = useAnimatedStyle(() => ({
    left: (range ? low.value : 0) + THUMB / 2,
    width: high.value - (range ? low.value : 0),
  }));

  return (
    <View
      className="h-7 justify-center"
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      <View className="mx-3.5 h-1.5 rounded-full bg-muted" />
      <Animated.View className="absolute h-1.5 rounded-full bg-primary" style={fill} />
      {width > 0 ? (
        <>
          {range ? (
            <Thumb
              x={low}
              lower={zero}
              upper={high}
              onMove={handlers.move}
              onEnd={handlers.end}
              label={label}
            />
          ) : null}
          <Thumb
            x={high}
            lower={range ? low : zero}
            upper={end}
            onMove={handlers.move}
            onEnd={handlers.end}
            label={label}
          />
        </>
      ) : null}
    </View>
  );
}
