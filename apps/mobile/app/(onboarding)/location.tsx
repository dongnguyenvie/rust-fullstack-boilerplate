import * as Localization from 'expo-localization';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import {
  onboardingErrorMessage,
  OnboardingLayout,
  useCompleteOnboarding,
  useOnboardingNav,
  useUpdateLocation,
} from '@/features/onboarding';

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
export default function LocationStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const { goBack } = useOnboardingNav('location');
  const [permission, setPermission] = useState<Permission>('unknown');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const updateLocation = useUpdateLocation();
  const complete = useCompleteOnboarding();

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
        position = await Location.getLastKnownPositionAsync();
      }
      if (!position) return setError(t('onboarding.location.unavailable'));
      // PRO-12: the IANA zone sets the super-like day boundary.
      const timeZone = Localization.getCalendars()[0]?.timeZone ?? 'UTC';
      const saved = await updateLocation.run({ lat: position.coords.latitude, lng: position.coords.longitude, timeZone });
      if (!saved.ok) return setError(onboardingErrorMessage(t, saved.error));
      const done = await complete.run();
      if (!done.ok) return setError(onboardingErrorMessage(t, done.error));
      router.replace('/(tabs)/discover');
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
    permission === 'blocked' ? t('onboarding.location.openSettings') : permission === 'granted' ? t('onboarding.location.finish') : t('onboarding.location.allow');

  return (
    <OnboardingLayout
      step="location"
      title={t('onboarding.location.title')}
      subtitle={t('onboarding.location.subtitle')}
      onBack={goBack}
      error={error}
      action={{
        label,
        onPress: allow,
        disabled: permission === 'unknown',
        loading: locating || updateLocation.fetching || complete.fetching,
      }}
    >
      <View className="items-center gap-4 py-6">
        <View className="size-24 items-center justify-center rounded-full bg-brand/10">
          <MapPin size={48} color="#7444C0" />
        </View>
        <Text className="text-center text-muted-foreground">{t('onboarding.location.privacy')}</Text>
        {permission === 'blocked' ? <Text className="text-center font-semibold text-pass">{t('onboarding.location.denied')}</Text> : null}
      </View>
    </OnboardingLayout>
  );
}
