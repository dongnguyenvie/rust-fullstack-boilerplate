import { OnboardingStep, MemberConsentSource } from '@repo/core';
import * as Localization from 'expo-localization';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import { useMarketingEmailOptIn } from '@/features/notifications';
import { OnboardingLayout } from '../components/onboarding-layout';
import { useOnboardingSave } from '../hooks/use-onboarding-save';
import { useOnboardingNav } from '../hooks/use-onboarding-nav';
import { useUpdateLocation } from '../hooks/use-update-location';
import { errorMessage } from '@/core/graphql';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

type Permission = 'unknown' | 'granted' | 'ask' | 'blocked';

async function readPermission(): Promise<Permission> {
  const p = await Location.getForegroundPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'ask' : 'blocked';
}

/**
 * PRO-8: explain, ask for foreground permission, send the position, then finish (PRO-9).
 * Without permission onboarding cannot finish: the screen links to the OS settings and
 * re-checks when the app comes back to the foreground.
 */
export function LocationStepScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const { goBack } = useOnboardingNav(OnboardingStep.LOCATION);
  const [permission, setPermission] = useState<Permission>('unknown');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const location = useUpdateLocation();
  const onboarding = useOnboardingSave();
  // MKT-4: optional and off; saved with source ONBOARDING before the last step completes.
  const [marketing, setMarketing] = useState(false);
  const marketingOptIn = useMarketingEmailOptIn();

  const refresh = useCallback(() => readPermission().then(setPermission, () => setPermission('ask')), []);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void refresh());
    return () => sub.remove();
  }, [refresh]);

  async function finish() {
    setError(null);
    setLocating(true);
    try {
      let position: Location.LocationObject | null = null;
      try {
        position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      } catch {
        // No fix right now (indoors, services busy): fall back to the last known one.
        position = await Location.getLastKnownPositionAsync();
      }
      if (!position) return setError(t('onboarding.location.unavailable'));
      // PRO-12: the IANA zone sets the super-like day boundary.
      const timeZone = Localization.getCalendars()[0]?.timeZone ?? 'UTC';
      const saved = await location.updateLocation({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        timeZone,
      });
      if (!saved.ok) return setError(errorMessage(t, 'onboarding', saved.error));
      // Best effort: a failed opt-in must not block onboarding; Settings can turn it on later.
      if (marketing) await marketingOptIn.toggle(true, MemberConsentSource.ONBOARDING);
      const done = await onboarding.complete();
      if (!done.ok) return setError(errorMessage(t, 'onboarding', done.error));
      router.replace(routes.discover);
    } finally {
      setLocating(false);
    }
  }

  async function allow() {
    if (permission === 'blocked') return void Linking.openSettings();
    if (permission !== 'granted') {
      const next = await Location.requestForegroundPermissionsAsync();
      if (!next.granted) return setPermission(next.canAskAgain ? 'ask' : 'blocked');
      setPermission('granted');
    }
    await finish();
  }

  const label =
    permission === 'blocked'
      ? t('common.openSettings')
      : permission === 'granted'
        ? t('onboarding.location.finish')
        : t('onboarding.location.allow');

  return (
    <OnboardingLayout
      step={OnboardingStep.LOCATION}
      title={t('onboarding.location.title')}
      subtitle={t('onboarding.location.subtitle')}
      onBack={goBack}
      error={error}
      action={{
        label,
        onPress: allow,
        disabled: permission === 'unknown',
        loading: locating || location.pending || onboarding.pending,
      }}
    >
      <View className="items-center gap-4 py-6">
        <View className="size-24 items-center justify-center rounded-full bg-accent">
          <MapPin size={48} color={colors.primary} />
        </View>
        <Text className="text-center text-muted-foreground">{t('onboarding.location.privacy')}</Text>
        <View className="w-full flex-row items-center gap-4 pt-2">
          <Text className="flex-1 text-sm">{t('onboarding.location.marketingEmail')}</Text>
          <Switch
            checked={marketing}
            onCheckedChange={setMarketing}
            aria-label={t('onboarding.location.marketingEmail')}
          />
        </View>
        {permission === 'blocked' ? (
          <Text className="text-center font-semibold text-pass">{t('onboarding.location.denied')}</Text>
        ) : null}
      </View>
    </OnboardingLayout>
  );
}
