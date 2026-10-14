import { Image } from 'expo-image';
import { useState } from 'react';
import { Plus, RotateCw, X } from 'lucide-react-native';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { PHOTO_LIMITS, PhotoModerationStatus } from '@repo/core';
import { useToast } from '@/components/toast';
import { useDialog } from '@/components/confirm-dialog';
import { Text } from '@/components/ui/text';
import type { PhotoFieldsFragment } from '@/graphql';
import { errorMessage, type ApiError } from '@/lib/graphql';
import { cn } from '@/lib/utils';
import { pickPhotos, type PhotoSource } from './prepare';
import type { PhotoGridState, PhotoUpload } from './use-photo-grid';
import { reportError } from '@/lib/observability';
import { useThemeColors } from '@/lib/use-theme-colors';
import { COLORS } from '@/lib/colors';

const TILE = 'overflow-hidden rounded-md';
/** Size of a tile in the wrapping grid; the profile's sortable grid passes its own. */
const GRID_TILE = 'aspect-[2/3] w-[31.5%]';

/** Message for an upload, delete or reorder failure (`photos.errors.<CODE>`, then the shared `errors.*`). */
export function photoErrorMessage(t: TFunction, error: ApiError) {
  return errorMessage(t, 'photos', error);
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  const colors = useThemeColors();
  return (
    <Pressable
      className="absolute right-1 top-1 size-7 items-center justify-center rounded-full bg-card shadow shadow-black/30"
      onPress={onPress}
      aria-label={label}
      hitSlop={8}
    >
      <X size={16} color={colors.ink} />
    </Pressable>
  );
}

export function PhotoTile({
  photo,
  main,
  removing,
  onRemove,
  className = GRID_TILE,
}: {
  photo: PhotoFieldsFragment;
  main: boolean;
  removing: boolean;
  onRemove: () => void;
  className?: string;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <View className={cn(TILE, className)}>
      <Image source={{ uri: photo.url }} style={{ flex: 1 }} contentFit="cover" />
      {photo.moderationStatus === PhotoModerationStatus.PENDING ? (
        <View className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5">
          <Text className="text-xs text-white">{t('photos.underReview')}</Text>
        </View>
      ) : null}
      {photo.moderationStatus === PhotoModerationStatus.REJECTED ? (
        <View className="absolute inset-0 items-center justify-center bg-black/60 p-2">
          <Text className="text-center text-xs font-semibold text-white">{t('photos.rejected')}</Text>
        </View>
      ) : null}
      {main && photo.moderationStatus !== PhotoModerationStatus.REJECTED ? (
        <View className="absolute left-1 top-1 rounded-full bg-primary px-2 py-0.5">
          <Text className="text-xs font-semibold text-white">{t('photos.main')}</Text>
        </View>
      ) : null}
      {removing ? (
        <View className="absolute inset-0 items-center justify-center bg-white/60">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <RemoveButton onPress={onRemove} label={t('photos.remove')} />
      )}
    </View>
  );
}

export function UploadTile({
  upload,
  onRetry,
  onDiscard,
  className = GRID_TILE,
}: {
  upload: PhotoUpload;
  onRetry: () => void;
  onDiscard: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const failed = upload.status === 'failed';
  return (
    <View className={cn(TILE, className)}>
      <Image source={{ uri: upload.original.uri }} style={{ flex: 1, opacity: 0.6 }} contentFit="cover" />
      {failed ? (
        <Pressable className="absolute inset-0 items-center justify-center gap-1 bg-black/50 p-2" onPress={onRetry} aria-label={t('common.retry')}>
          <RotateCw size={22} color={COLORS.white} />
          <Text className="text-center text-xs font-semibold text-white">{t('common.retry')}</Text>
          <Text className="text-center text-[10px] text-white/80" numberOfLines={3}>
            {upload.error ? photoErrorMessage(t, upload.error) : t('errors.unknown')}
          </Text>
        </Pressable>
      ) : (
        <View className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-white/60">
          <View className="h-full bg-primary" style={{ width: `${Math.round(upload.progress * 100)}%` }} />
        </View>
      )}
      {failed ? <RemoveButton onPress={onDiscard} label={t('photos.remove')} /> : null}
    </View>
  );
}

export function EmptyTile({ onPress, className = GRID_TILE }: { onPress?: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <Pressable
      className={cn(TILE, className, 'items-center justify-center border-2 border-dashed border-input bg-muted')}
      onPress={onPress}
      disabled={!onPress}
      aria-label={t('photos.add')}
    >
      <View className="size-8 items-center justify-center rounded-full bg-primary">
        <Plus size={20} color={COLORS.white} />
      </View>
    </Pressable>
  );
}

/** Library / camera choice for an empty slot; picked images are queued on the grid. */
export function usePhotoPicker(grid: PhotoGridState) {
  const { t } = useTranslation();
  const dialog = useDialog();
  const toast = useToast();

  async function pick(source: PhotoSource) {
    try {
      const result = await pickPhotos(source, grid.freeSlots);
      if ('permission' in result) {
        const settings = await dialog.confirm({
          title: t('photos.cameraDeniedTitle'),
          body: t('photos.cameraDeniedBody'),
          confirmLabel: t('common.openSettings'),
        });
        if (settings) void Linking.openSettings();
        return;
      }
      grid.add(result.images);
    } catch (e) {
      reportError(e, 'photos.picker');
      toast.show(t('errors.unknown'));
    }
  }

  return async () => {
    const source = await dialog.choose<PhotoSource>({
      title: t('photos.addTitle'),
      actions: [
        { value: 'library', label: t('photos.library') },
        { value: 'camera', label: t('photos.camera') },
      ],
    });
    if (source) void pick(source);
  };
}

/** 3×3 grid: server photos in position order, uploads in flight, then empty slots that open the picker. */
export function PhotoGrid({ grid }: { grid: PhotoGridState }) {
  const { t } = useTranslation();
  const choose = usePhotoPicker(grid);
  const [error, setError] = useState<ApiError | null>(null);
  const emptyCount = Math.max(0, PHOTO_LIMITS.max - grid.photos.length - grid.uploads.length);

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {grid.photos.map((photo, index) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            main={index === 0}
            removing={grid.removing === photo.id}
            onRemove={() =>
              void grid.remove(photo.id).then((result) => setError(result.ok ? null : result.error))
            }
          />
        ))}
        {grid.uploads.map((upload) => (
          <UploadTile key={upload.key} upload={upload} onRetry={() => grid.retry(upload)} onDiscard={() => grid.discard(upload.key)} />
        ))}
        {Array.from({ length: emptyCount }, (_, i) => (
          <EmptyTile key={`empty-${i}`} onPress={grid.loading ? undefined : choose} />
        ))}
      </View>
      {error ? <Text className="text-pass">{photoErrorMessage(t, error)}</Text> : null}
    </View>
  );
}
