import { PROFILE_VIDEO_LIMITS, PhotoModerationStatus } from '@repo/core';
import { useState } from 'react';
import { Film, RefreshCw, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDialog } from '@/shared/components/confirm-dialog';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import { LoopingVideo } from '@/features/profile-card';
import { errorMessage, type ApiError } from '@/core/graphql';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { useProfileVideo } from '../hooks/use-profile-video';

/**
 * PRO-154: the clip with its moderation status, Replace and Delete; empty state "Add a video".
 * Uploads and deletes apply at once, outside the form Save.
 */
export function VideoEditor() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { video, loading, upload, pending, pickAndUpload, remove } = useProfileVideo();
  const [error, setError] = useState<ApiError | null>(null);
  const pick = async () => {
    setError(null);
    const result = await pickAndUpload();
    if (!result.ok) setError(result.error);
  };
  const busy = upload !== null || pending;
  const seconds = PROFILE_VIDEO_LIMITS.maxDurationMs / 1000;
  const megabytes = PROFILE_VIDEO_LIMITS.maxBytes / (1024 * 1024);

  const dialog = useDialog();
  const confirmDelete = async () => {
    const ok = await dialog.confirm({
      title: t('profile.edit.video.deleteTitle'),
      body: t('profile.edit.video.deleteBody'),
      confirmLabel: t('profile.edit.video.delete'),
      destructive: true,
    });
    if (!ok) return;
    setError(null);
    const result = await remove();
    if (!result.ok) setError(result.error);
  };

  if (loading) return <ActivityIndicator color={colors.primary} />;

  return (
    <View className="gap-3">
      <Text className="text-sm text-muted-foreground">
        {t('profile.edit.video.hint', { seconds, megabytes })}
      </Text>
      {video ? (
        <View className="w-2/3 self-center">
          <LoopingVideo
            key={video.id}
            url={video.url}
            width={video.width}
            height={video.height}
            className="rounded-card"
          />
          {video.moderationStatus === PhotoModerationStatus.PENDING ? (
            <View className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5">
              <Text className="text-xs text-white">{t('profile.edit.video.underReview')}</Text>
            </View>
          ) : null}
          {video.moderationStatus === PhotoModerationStatus.REJECTED ? (
            <View className="absolute inset-0 items-center justify-center gap-1 rounded-card bg-black/60 p-3">
              <Text className="text-center font-semibold text-white">{t('profile.edit.video.rejected')}</Text>
              {video.rejectionReason ? (
                <Text className="text-center text-xs text-white/80">{video.rejectionReason}</Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : upload ? null : (
        <Pressable
          className="aspect-[3/4] w-2/3 items-center justify-center gap-2 self-center rounded-card border-2 border-dashed border-input bg-muted"
          onPress={() => void pick()}
          aria-label={t('profile.edit.video.add')}
        >
          <Film size={28} color={colors.primary} />
          <Text className="font-semibold text-primary">{t('profile.edit.video.add')}</Text>
        </Pressable>
      )}
      {upload ? (
        <View className="gap-1.5">
          <Text className="text-sm text-muted-foreground">
            {t('profile.edit.video.uploading', { percent: Math.round(upload.progress * 100) })}
          </Text>
          <View className="h-1.5 overflow-hidden rounded-full bg-muted">
            <View className="h-full bg-primary" style={{ width: `${Math.round(upload.progress * 100)}%` }} />
          </View>
        </View>
      ) : null}
      {error ? (
        <Text className="text-sm text-pass">
          {errorMessage(t, 'profile.edit.video', error, { seconds, megabytes })}
        </Text>
      ) : null}
      {video ? (
        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" onPress={() => void pick()} disabled={busy}>
            <RefreshCw size={16} color={colors.primary} />
            <Text>{t('profile.edit.video.replace')}</Text>
          </Button>
          <Button variant="outline" className="flex-1" onPress={confirmDelete} disabled={busy}>
            {pending ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Trash2 size={16} color={colors.primary} />
            )}
            <Text>{t('profile.edit.video.delete')}</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
}
