import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { BadgeCheck, Eye, Pencil, Settings, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PhotoModerationStatus } from '@repo/core';
import { GradientFill } from '@/shared/ui/gradient';
import { Card, CardContent } from '@/shared/ui/card';
import { Separator } from '@/shared/ui/separator';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import { usePhotoGrid } from '@/features/photos';
import { ageFromBirthday } from '../birthday';
import { profileCompletion } from '../completion';
import { useMyProfile } from '../hooks/use-my-profile';
import { usePauseProfile } from '../hooks/use-pause-profile';
import { nameAge } from '@/features/profile-card';
import { errorMessage } from '@/core/graphql';
import { SettingsRow } from '@/features/settings';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { LoadError } from '@/shared/components/load-error';
import { COLORS } from '@/shared/theme/colors';

export function ProfileScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const { me, profile, loading, error, reload } = useMyProfile();
  const grid = usePhotoGrid();
  const pause = usePauseProfile();
  const [pauseError, setPauseError] = useState<string | null>(null);

  const main = grid.photos.find((p) => p.moderationStatus !== PhotoModerationStatus.REJECTED);
  const completion = profileCompletion(profile, grid.usableCount);
  const paused = profile?.paused ?? false;

  async function togglePause(next: boolean) {
    setPauseError(null);
    const result = await pause.setPaused(next);
    if (!result.ok) setPauseError(errorMessage(t, 'profile.pause', result.error));
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
        <Text className="font-display text-3xl">{t('profile.title')}</Text>
        <Pressable onPress={() => router.push(routes.settings)} aria-label={t('settings.title')} hitSlop={8}>
          <Settings size={26} color={colors.muted} />
        </Pressable>
      </View>
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !me ? (
        <LoadError
          className="flex-1"
          title={t('profile.loadError')}
          error={error}
          ns="profile"
          onRetry={reload}
        />
      ) : (
        <ScrollView contentContainerClassName="gap-4 p-5">
          <View className="items-center gap-3">
            <Pressable onPress={() => router.push(routes.profileEdit)} aria-label={t('profile.editProfile')}>
              <View className="size-[136px] items-center justify-center rounded-full">
                <GradientFill />
                <View className="size-32 overflow-hidden rounded-full border-4 border-background bg-muted">
                  {main ? <Image source={{ uri: main.url }} style={{ flex: 1 }} contentFit="cover" /> : null}
                </View>
              </View>
              <View className="absolute bottom-1 right-1 size-9 items-center justify-center rounded-full border-2 border-background bg-primary">
                <Pencil size={16} color={COLORS.white} />
              </View>
            </Pressable>
            <Text className="font-display text-2xl">
              {nameAge({ firstName: me.firstName ?? null, age: ageFromBirthday(me.birthday) })}
            </Text>
            {paused ? (
              <View className="rounded-full bg-muted px-3 py-1">
                <Text className="text-sm font-semibold text-muted-foreground">
                  {t('profile.pause.badge')}
                </Text>
              </View>
            ) : null}
          </View>

          {completion.next ? (
            <Card>
              <CardContent className="gap-2">
                <View className="flex-row items-center justify-between">
                  <Text className="font-semibold">
                    {t('profile.completion.title', { percent: completion.percent })}
                  </Text>
                </View>
                <View className="h-2 overflow-hidden rounded-full bg-muted">
                  <View
                    className="h-full overflow-hidden rounded-full"
                    style={{ width: `${completion.percent}%` }}
                  >
                    <GradientFill />
                  </View>
                </View>
                <Pressable onPress={() => router.push(routes.profileEdit)}>
                  <Text className="text-sm text-primary">
                    {t(`profile.completion.hints.${completion.next}`)}
                  </Text>
                </Pressable>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardContent>
              <SettingsRow
                icon={<Pencil size={22} color={colors.primary} />}
                label={t('profile.editProfile')}
                onPress={() => router.push(routes.profileEdit)}
              />
              <Separator />
              <SettingsRow
                icon={<Eye size={22} color={colors.primary} />}
                label={t('profile.preview.title')}
                onPress={() => router.push(routes.profilePreview)}
              />
              <Separator />
              <SettingsRow
                icon={<BadgeCheck size={22} color={colors.primary} />}
                label={t('verification.title')}
                onPress={() => router.push(routes.verification)}
              />
              <Separator />
              <SettingsRow
                icon={<SlidersHorizontal size={22} color={colors.primary} />}
                label={t('profile.discovery.title')}
                onPress={() => router.push(routes.discoverySettings)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="gap-2">
              <View className="flex-row items-center justify-between gap-4">
                <Text className="flex-1 text-lg font-semibold">{t('profile.pause.title')}</Text>
                <Switch
                  checked={paused}
                  onCheckedChange={(next) => void togglePause(next)}
                  disabled={pause.pending}
                  aria-label={t('profile.pause.title')}
                />
              </View>
              <Text className="text-sm text-muted-foreground">
                {t(paused ? 'profile.pause.onBody' : 'profile.pause.offBody')}
              </Text>
              {pauseError ? <Text className="text-sm text-pass">{pauseError}</Text> : null}
            </CardContent>
          </Card>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
