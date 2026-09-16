import { Image } from 'expo-image';
import { Plus, RotateCw, X } from 'lucide-react-native';
import { ActivityIndicator, Alert, Linking, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import type { PhotoFieldsFragment } from '@/graphql/graphql';
import { pickPhotos, type PhotoSource } from './prepare';
import { PHOTOS_MAX, type PhotoGridState, type PhotoUpload } from './use-photo-grid';

const BRAND = '#7444C0';
const TILE = 'aspect-[2/3] w-[31.5%] overflow-hidden rounded-md';

const KNOWN_ERRORS = new Set(['NETWORK', 'PHOTOS_MAX', 'PHOTOS_MIN', 'PHOTO_INVALID']);

export function photoErrorKey(code: string) {
  return `photos.errors.${KNOWN_ERRORS.has(code) ? code : 'UNKNOWN'}` as const;
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      className="absolute right-1 top-1 size-7 items-center justify-center rounded-full bg-white shadow shadow-black/30"
      onPress={onPress}
      aria-label={label}
      hitSlop={8}
    >
      <X size={16} color="#363636" />
    </Pressable>
  );
}

function PhotoTile({ photo, main, removing, onRemove }: { photo: PhotoFieldsFragment; main: boolean; removing: boolean; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <View className={TILE}>
      <Image source={{ uri: photo.url }} style={{ flex: 1 }} contentFit="cover" />
      {photo.moderationStatus === 'PENDING' ? (
        <View className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5">
          <Text className="text-xs text-white">{t('photos.underReview')}</Text>
        </View>
      ) : null}
      {photo.moderationStatus === 'REJECTED' ? (
        <View className="absolute inset-0 items-center justify-center bg-black/60 p-2">
          <Text className="text-center text-xs font-semibold text-white">{t('photos.rejected')}</Text>
        </View>
      ) : null}
      {main && photo.moderationStatus !== 'REJECTED' ? (
        <View className="absolute left-1 top-1 rounded-full bg-brand px-2 py-0.5">
          <Text className="text-xs font-semibold text-white">{t('photos.main')}</Text>
        </View>
      ) : null}
      {removing ? (
        <View className="absolute inset-0 items-center justify-center bg-white/60">
          <ActivityIndicator color={BRAND} />
        </View>
      ) : (
        <RemoveButton onPress={onRemove} label={t('photos.remove')} />
      )}
    </View>
  );
}

function UploadTile({ upload, onRetry, onDiscard }: { upload: PhotoUpload; onRetry: () => void; onDiscard: () => void }) {
  const { t } = useTranslation();
  const failed = upload.status === 'failed';
  return (
    <View className={TILE}>
      <Image source={{ uri: upload.original.uri }} style={{ flex: 1, opacity: 0.6 }} contentFit="cover" />
      {failed ? (
        <Pressable className="absolute inset-0 items-center justify-center gap-1 bg-black/50 p-2" onPress={onRetry} aria-label={t('photos.retry')}>
          <RotateCw size={22} color="#FFFFFF" />
          <Text className="text-center text-xs font-semibold text-white">{t('photos.retry')}</Text>
          <Text className="text-center text-[10px] text-white/80" numberOfLines={3}>
            {t(photoErrorKey(upload.errorCode ?? 'UNKNOWN'))}
          </Text>
        </Pressable>
      ) : (
        <View className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-white/60">
          <View className="h-full bg-brand" style={{ width: `${Math.round(upload.progress * 100)}%` }} />
        </View>
      )}
      {failed ? <RemoveButton onPress={onDiscard} label={t('photos.remove')} /> : null}
    </View>
  );
}

function EmptyTile({ onPress }: { onPress?: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      className={`${TILE} items-center justify-center border-2 border-dashed border-input bg-muted`}
      onPress={onPress}
      disabled={!onPress}
      aria-label={t('photos.add')}
    >
      <View className="size-8 items-center justify-center rounded-full bg-brand">
        <Plus size={20} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

/** 3×3 grid: server photos in position order, uploads in flight, then empty slots that open the picker. */
export function PhotoGrid({ grid }: { grid: PhotoGridState }) {
  const { t } = useTranslation();

  async function pick(source: PhotoSource) {
    try {
      const result = await pickPhotos(source, grid.freeSlots);
      if ('permission' in result) {
        Alert.alert(t('photos.cameraDeniedTitle'), t('photos.cameraDeniedBody'), [
          { text: t('photos.cancel'), style: 'cancel' },
          { text: t('photos.openSettings'), onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      grid.add(result.images);
    } catch {
      Alert.alert(t('photos.errors.UNKNOWN'));
    }
  }

  function choose() {
    Alert.alert(t('photos.addTitle'), undefined, [
      { text: t('photos.library'), onPress: () => void pick('library') },
      { text: t('photos.camera'), onPress: () => void pick('camera') },
      { text: t('photos.cancel'), style: 'cancel' },
    ]);
  }

  const emptyCount = Math.max(0, PHOTOS_MAX - grid.photos.length - grid.uploads.length);

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {grid.photos.map((photo, index) => (
          <PhotoTile
            key={photo.id}
            photo={photo}
            main={index === 0}
            removing={grid.removing === photo.id}
            onRemove={() => void grid.remove(photo.id)}
          />
        ))}
        {grid.uploads.map((upload) => (
          <UploadTile key={upload.key} upload={upload} onRetry={() => grid.retry(upload)} onDiscard={() => grid.discard(upload.key)} />
        ))}
        {Array.from({ length: emptyCount }, (_, i) => (
          <EmptyTile key={`empty-${i}`} onPress={grid.loading ? undefined : choose} />
        ))}
      </View>
      {grid.errorCode ? <Text className="text-pass">{t(photoErrorKey(grid.errorCode))}</Text> : null}
    </View>
  );
}
