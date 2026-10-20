import { PHOTO_LIMITS, PhotoModerationStatus } from '@repo/core';
import { useEffect, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from '@/components/ui/text';
import type { PhotoFieldsFragment } from '@/graphql';
import type { ApiError } from '@/lib/graphql';
import {
  EmptyTile,
  PhotoTile,
  photoErrorMessage,
  UploadTile,
  usePhotoPicker,
  type PhotoGridState,
} from '@/features/photos';

const COLUMNS = 3;
const GAP = 8;
/** Hold this long before a photo lifts and can be dragged; a shorter touch scrolls or taps. */
const LONG_PRESS_MS = 250;
const SPRING = { damping: 20, stiffness: 220 };

type Positions = Record<string, number>;
type Size = { tileW: number; tileH: number };

function slot(index: number, { tileW, tileH }: Size) {
  'worklet';
  return { x: (index % COLUMNS) * (tileW + GAP), y: Math.floor(index / COLUMNS) * (tileH + GAP) };
}

/** Moves the photo at `from` to `to` and shifts the ones in between. */
function move(positions: Positions, from: number, to: number): Positions {
  'worklet';
  const next: Positions = {};
  for (const id in positions) {
    const p = positions[id]!;
    if (p === from) next[id] = to;
    else if (from < to && p > from && p <= to) next[id] = p - 1;
    else if (from > to && p >= to && p < from) next[id] = p + 1;
    else next[id] = p;
  }
  return next;
}

const toPositions = (ids: string[]): Positions => Object.fromEntries(ids.map((id, i) => [id, i]));

function DraggableTile({
  id,
  initialIndex,
  count,
  size,
  positions,
  enabled,
  onDrop,
  children,
}: {
  id: string;
  initialIndex: number;
  count: number;
  size: Size;
  positions: SharedValue<Positions>;
  enabled: boolean;
  onDrop: (positions: Positions) => void;
  children: React.ReactNode;
}) {
  const start = slot(initialIndex, size);
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const active = useSharedValue(false);

  // Follow the slot whenever another tile pushes this one, or the server order changes.
  useAnimatedReaction(
    () => positions.value[id],
    (index) => {
      if (active.value || index === undefined) return;
      const target = slot(index, size);
      x.value = withSpring(target.x, SPRING);
      y.value = withSpring(target.y, SPRING);
    },
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .activateAfterLongPress(LONG_PRESS_MS)
        .onStart(() => {
          active.value = true;
          startX.value = x.value;
          startY.value = y.value;
        })
        .onUpdate((event) => {
          x.value = startX.value + event.translationX;
          y.value = startY.value + event.translationY;
          const rows = Math.ceil(count / COLUMNS);
          const col = Math.min(COLUMNS - 1, Math.max(0, Math.round(x.value / (size.tileW + GAP))));
          const row = Math.min(rows - 1, Math.max(0, Math.round(y.value / (size.tileH + GAP))));
          const to = Math.min(count - 1, row * COLUMNS + col);
          const from = positions.value[id];
          if (from !== undefined && to !== from) positions.value = move(positions.value, from, to);
        })
        .onFinalize(() => {
          if (!active.value) return;
          active.value = false;
          const target = slot(positions.value[id] ?? 0, size);
          x.value = withSpring(target.x, SPRING);
          y.value = withSpring(target.y, SPRING);
          scheduleOnRN(onDrop, positions.value);
        }),
    [enabled, count, size, id, onDrop],
  );

  const style = useAnimatedStyle(() => ({
    position: 'absolute',
    width: size.tileW,
    height: size.tileH,
    zIndex: active.value ? 10 : 1,
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: withSpring(active.value ? 1.05 : 1, SPRING) },
    ],
    opacity: active.value ? 0.9 : 1,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style}>{children}</Animated.View>
    </GestureDetector>
  );
}

/**
 * Profile photo grid (PRO-22): hold a photo and drag it to a new slot → `reorderPhotos`
 * with the full order; position 0 is the main photo. Uploads and empty slots come after
 * the photos and are not draggable. Deleting keeps the 2-photo minimum (PRO-23) locally.
 */
export function SortablePhotoGrid({ grid }: { grid: PhotoGridState }) {
  const { t } = useTranslation();
  const choose = usePhotoPicker(grid);
  const [width, setWidth] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);
  const serverIds = grid.photos.map((p) => p.id);
  const serverKey = serverIds.join(',');
  const [order, setOrder] = useState<string[]>(serverIds);
  const positions = useSharedValue<Positions>(toPositions(serverIds));

  // The server order wins whenever it changes (upload, delete, reorder saved or refused).
  useEffect(() => {
    setOrder(serverIds);
    positions.value = toPositions(serverIds);
  }, [serverKey]);

  const byId = new Map(grid.photos.map((p) => [p.id, p] as const));
  const photos = order.map((id) => byId.get(id)).filter((p): p is PhotoFieldsFragment => Boolean(p));
  const tileW = width > 0 ? (width - GAP * (COLUMNS - 1)) / COLUMNS : 0;
  const size = useMemo(() => ({ tileW, tileH: tileW * 1.5 }), [tileW]);
  const rows = Math.ceil(PHOTO_LIMITS.max / COLUMNS);
  const emptyCount = Math.max(0, PHOTO_LIMITS.max - photos.length - grid.uploads.length);

  const onDrop = useMemo(
    () => (next: Positions) => {
      const ids = Object.keys(next).sort((a, b) => next[a]! - next[b]!);
      if (ids.join(',') === order.join(',')) return;
      setOrder(ids);
      void grid.reorder(ids).then((result) => {
        setError(result.ok ? null : result.error);
        if (result.ok) return;
        // Refused or offline: the server order did not change, so put the tiles back.
        setOrder(serverIds);
        positions.value = toPositions(serverIds);
      });
    },
    [order, serverKey, grid.reorder],
  );

  function remove(photo: PhotoFieldsFragment) {
    // PRO-23: the API refuses it too; checking here avoids a round trip.
    if (photo.moderationStatus !== PhotoModerationStatus.REJECTED && grid.usableCount <= PHOTO_LIMITS.min) {
      setError({ code: 'PHOTOS_MIN' });
      return;
    }
    setError(null);
    void grid.remove(photo.id).then((result) => setError(result.ok ? null : result.error));
  }

  const staticStyle = (index: number) => {
    const { x, y } = slot(index, size);
    return { position: 'absolute' as const, left: x, top: y, width: size.tileW, height: size.tileH };
  };

  return (
    <View className="gap-3">
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: rows * size.tileH + (rows - 1) * GAP }}
      >
        {width > 0 ? (
          <>
            {photos.map((photo, index) => (
              <DraggableTile
                key={photo.id}
                id={photo.id}
                initialIndex={index}
                count={photos.length}
                size={size}
                positions={positions}
                enabled={photos.length > 1 && !grid.removing}
                onDrop={onDrop}
              >
                <PhotoTile
                  photo={photo}
                  main={index === 0}
                  removing={grid.removing === photo.id}
                  onRemove={() => remove(photo)}
                  className="size-full"
                />
              </DraggableTile>
            ))}
            {grid.uploads.map((upload, i) => (
              <View key={upload.key} style={staticStyle(photos.length + i)}>
                <UploadTile
                  upload={upload}
                  onRetry={() => grid.retry(upload)}
                  onDiscard={() => grid.discard(upload.key)}
                  className="size-full"
                />
              </View>
            ))}
            {Array.from({ length: emptyCount }, (_, i) => (
              <View key={`empty-${i}`} style={staticStyle(photos.length + grid.uploads.length + i)}>
                <EmptyTile onPress={grid.loading ? undefined : choose} className="size-full" />
              </View>
            ))}
          </>
        ) : null}
      </View>
      <Text className="text-sm text-muted-foreground">{t('profile.edit.photosHint')}</Text>
      {error ? <Text className="text-pass">{photoErrorMessage(t, error)}</Text> : null}
    </View>
  );
}
