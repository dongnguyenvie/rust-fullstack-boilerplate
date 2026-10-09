import * as Localization from 'expo-localization';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { MapPin, PauseCircle, SearchX, WifiOff } from 'lucide-react-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useUpdateLocation } from '@/features/onboarding';
import { routes } from '@/lib/routes';
import { useThemeColors } from '@/lib/theme';


function StateView({ icon, title, body, children }: { icon: ReactNode; title: string; body?: string; children?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 px-8">
      <View className="size-24 items-center justify-center rounded-full bg-accent">{icon}</View>
      <Text className="text-center text-2xl font-extrabold">{title}</Text>
      {body ? <Text className="text-center text-muted-foreground">{body}</Text> : null}
      <View className="w-full gap-2 pt-3">{children}</View>
    </View>
  );
}

/** Loading: a card-shaped placeholder. */
export function DeckSkeleton() {
  return (
    <View className="flex-1 gap-3">
      <Skeleton className="flex-1 rounded-card" />
      <View className="gap-2 px-2">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </View>
    </View>
  );
}

/** DIS-23: nobody left, even after widening. */
export function DeckExhausted({ onRetry }: { onRetry: () => void }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <StateView icon={<SearchX size={44} color={colors.primary} />} title={t('discover.exhausted.title')} body={t('discover.exhausted.body')}>
      <Button onPress={() => router.push(routes.discoverySettings)}>
        <Text>{t('discover.exhausted.settings')}</Text>
      </Button>
      <Button variant="ghost" onPress={onRetry}>
        <Text>{t('discover.exhausted.refresh')}</Text>
      </Button>
    </StateView>
  );
}

/** PRO-61: a paused member gets an empty deck. */
export function DeckPaused() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <StateView icon={<PauseCircle size={44} color={colors.primary} />} title={t('discover.paused.title')} body={t('discover.paused.body')}>
      <Button onPress={() => router.push(routes.profile)}>
        <Text>{t('discover.paused.open')}</Text>
      </Button>
    </StateView>
  );
}

export function DeckError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <StateView icon={<WifiOff size={44} color={colors.primary} />} title={t('discover.error.title')} body={message}>
      <Button variant="outline" onPress={onRetry}>
        <Text>{t('common.retry')}</Text>
      </Button>
    </StateView>
  );
}

type Permission = 'unknown' | 'granted' | 'ask' | 'blocked';

async function readPermission(): Promise<Permission> {
  const p = await Location.getForegroundPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'ask' : 'blocked';
}

/**
 * DIS-24: no stored location. Ask for foreground permission (or open the OS settings
 * once refused), send the position, then reload the deck.
 */
export function DeckLocationRequired({ onSaved }: { onSaved: () => void }) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const [permission, setPermission] = useState<Permission>('unknown');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const updateLocation = useUpdateLocation();

  const refresh = useCallback(() => readPermission().then(setPermission, () => setPermission('ask')), []);
  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void refresh());
    return () => sub.remove();
  }, [refresh]);

  async function share() {
    setError(null);
    if (permission === 'blocked') return void Linking.openSettings();
    if (permission !== 'granted') {
      const next = await Location.requestForegroundPermissionsAsync();
      if (!next.granted) return setPermission(next.canAskAgain ? 'ask' : 'blocked');
      setPermission('granted');
    }
    setLocating(true);
    try {
      let position: Location.LocationObject | null = null;
      try {
        position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      } catch {
        // No fix right now (indoors, services busy): fall back to the last known one.
        position = await Location.getLastKnownPositionAsync();
      }
      if (!position) return setError(t('discover.location.unavailable'));
      const timeZone = Localization.getCalendars()[0]?.timeZone ?? 'UTC';
      const saved = await updateLocation.run({ lat: position.coords.latitude, lng: position.coords.longitude, timeZone });
      if (!saved.ok) return setError(t('discover.location.failed'));
      onSaved();
    } finally {
      setLocating(false);
    }
  }

  return (
    <StateView icon={<MapPin size={44} color={colors.primary} />} title={t('discover.location.title')} body={t('discover.location.body')}>
      {permission === 'blocked' ? <Text className="text-center font-semibold text-pass">{t('discover.location.denied')}</Text> : null}
      {error ? <Text className="text-center text-pass">{error}</Text> : null}
      <Button onPress={share} disabled={permission === 'unknown' || locating}>
        {locating ? <ActivityIndicator color="#FFFFFF" /> : null}
        <Text>{permission === 'blocked' ? t('common.openSettings') : t('discover.location.allow')}</Text>
      </Button>
    </StateView>
  );
}
