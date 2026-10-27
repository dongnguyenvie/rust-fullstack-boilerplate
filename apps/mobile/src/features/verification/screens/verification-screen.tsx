import { Image } from 'expo-image';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from 'expo-router';
import { Linking, ActivityIndicator, ScrollView, View } from 'react-native';
import { BadgeCheck, Clock } from 'lucide-react-native';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type VerificationPose, MemberVerificationStatus } from '@repo/core';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import type { LocalImage } from '@/shared/utils/image';

import { LoadError } from '@/shared/components/load-error';
import { errorMessage } from '@/core/graphql';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { COLORS } from '@/shared/theme/colors';
import { useMyVerification } from '../hooks/use-my-verification';
import { useVerificationFlow } from '../hooks/use-verification-flow';

type Phase = 'idle' | 'camera' | 'review' | 'sending';

/**
 * Selfie verification (MOD-60..63): a random pose from the API, a front-camera
 * shot (no gallery), then upload and submit. Shows the member's current state otherwise.
 */
export function VerificationScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { verification, loading, error, reload } = useMyVerification();
  const flow = useVerificationFlow();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [request, setRequest] = useState<{ id: string; pose: VerificationPose } | null>(null);
  const [shot, setShot] = useState<LocalImage | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const navigation = useNavigation();

  // Full-screen camera: the pose label would sit under the header; Cancel goes back to the intro.
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: phase !== 'camera' });
  }, [navigation, phase]);

  const errorText = (code: string) => errorMessage(t, 'verification', { code });

  async function begin() {
    setFailure(null);
    const granted = permission?.granted ? permission : await requestPermission();
    if (!granted.granted) {
      setFailure('CAMERA_DENIED');
      return;
    }
    const started = await flow.start();
    if (!started.ok) {
      setFailure(started.error.code);
      return;
    }
    setRequest(started.value);
    setShot(null);
    setPhase('camera');
  }

  async function capture() {
    const picture = await camera.current?.takePictureAsync({ quality: 1, exif: false });
    if (!picture) return;
    setShot({ uri: picture.uri, width: picture.width, height: picture.height });
    setPhase('review');
  }

  async function submit() {
    if (!request || !shot) return;
    setFailure(null);
    setPhase('sending');
    const result = await flow.send(request.id, shot);
    if (!result.ok) {
      setFailure(result.error.code);
      setPhase('review');
      return;
    }
    setRequest(null);
    setShot(null);
    setPhase('idle');
    reload();
  }

  if (phase === 'camera' && request) {
    return (
      <View className="flex-1 bg-black">
        <CameraView ref={camera} style={{ flex: 1 }} facing="front" />
        <SafeAreaView className="absolute inset-x-0 top-0 items-center px-5" edges={['top']}>
          <View className="mt-3 rounded-2xl bg-black/60 px-4 py-3">
            <Text className="text-center text-lg font-bold text-white">
              {t(`verification.poses.${request.pose}`)}
            </Text>
          </View>
        </SafeAreaView>
        <SafeAreaView
          className="absolute inset-x-0 bottom-0 flex-row items-center justify-center gap-4 px-5 pb-4"
          edges={['bottom']}
        >
          <Button variant="secondary" onPress={() => setPhase('idle')}>
            <Text>{t('common.cancel')}</Text>
          </Button>
          <Button onPress={() => void capture()} aria-label={t('verification.capture')}>
            <Text>{t('verification.capture')}</Text>
          </Button>
        </SafeAreaView>
      </View>
    );
  }

  if ((phase === 'review' || phase === 'sending') && request && shot) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-4 p-5">
        <Text className="text-center text-lg font-semibold">{t(`verification.poses.${request.pose}`)}</Text>
        <View className="aspect-[3/4] w-full overflow-hidden rounded-card bg-muted">
          <Image source={{ uri: shot.uri }} style={{ flex: 1 }} contentFit="cover" />
        </View>
        {failure ? <Text className="text-center text-pass">{errorText(failure)}</Text> : null}
        {phase === 'sending' ? (
          <View className="items-center gap-2">
            <ActivityIndicator color={colors.primary} />
            <Text className="text-sm text-muted-foreground">
              {t('verification.sending', { percent: Math.round(flow.progress * 100) })}
            </Text>
          </View>
        ) : (
          <View className="gap-3">
            <Button onPress={() => void submit()}>
              <Text>{t('verification.use')}</Text>
            </Button>
            <Button variant="outline" onPress={() => setPhase('camera')}>
              <Text>{t('verification.retake')}</Text>
            </Button>
          </View>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-4 p-5">
      {loading ? (
        <View className="items-center py-10">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !verification ? (
        <LoadError title={t('verification.loadError')} error={error} ns="verification" onRetry={reload} />
      ) : verification.badge ? (
        <View className="items-center gap-3 py-8">
          <BadgeCheck size={64} color={COLORS.white} fill={COLORS.superlike} />
          <Text className="text-2xl font-extrabold">{t('verification.verified.title')}</Text>
          <Text className="text-center text-muted-foreground">{t('verification.verified.body')}</Text>
        </View>
      ) : verification.status === MemberVerificationStatus.PENDING ? (
        <View className="items-center gap-3 py-8">
          <Clock size={56} color={colors.primary} />
          <Text className="text-2xl font-extrabold">{t('verification.pending.title')}</Text>
          <Text className="text-center text-muted-foreground">{t('verification.pending.body')}</Text>
          <Button variant="outline" onPress={reload}>
            <Text>{t('verification.refresh')}</Text>
          </Button>
        </View>
      ) : (
        <View className="gap-4 py-4">
          <Text className="text-2xl font-extrabold">{t('verification.intro.title')}</Text>
          <Text className="text-muted-foreground">{t('verification.intro.body')}</Text>
          {verification.status === MemberVerificationStatus.APPROVED ? (
            <Text className="text-muted-foreground">{t('verification.intro.dropped')}</Text>
          ) : null}
          {verification.status === MemberVerificationStatus.REJECTED ? (
            <Text className="text-pass">
              {t('verification.rejected', {
                reason: t(`verification.reasons.${verification.reason ?? 'other'}`, {
                  defaultValue: t('verification.reasons.other'),
                }),
              })}
            </Text>
          ) : null}
          {failure === 'CAMERA_DENIED' ? (
            <View className="gap-2">
              <Text className="text-pass">{t('verification.errors.CAMERA_DENIED')}</Text>
              <Button variant="outline" onPress={() => void Linking.openSettings()}>
                <Text>{t('common.openSettings')}</Text>
              </Button>
            </View>
          ) : failure ? (
            <Text className="text-pass">{errorText(failure)}</Text>
          ) : null}
          <Button onPress={() => void begin()} disabled={verification.attemptsLeft === 0}>
            <Text>
              {t(
                verification.status === MemberVerificationStatus.REJECTED
                  ? 'common.retry'
                  : 'verification.start',
              )}
            </Text>
          </Button>
        </View>
      )}
    </ScrollView>
  );
}
