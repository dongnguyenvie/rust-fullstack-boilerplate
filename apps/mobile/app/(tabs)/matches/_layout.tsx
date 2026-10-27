import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStackScreenOptions } from '@/shared/hooks/use-stack-screen-options';

/** A deep link or push straight to a nested screen still gets `index` underneath for Back (ENG-344). */
export const unstable_settings = { initialRouteName: 'index' };

export default function MatchesLayout() {
  const screenOptions = useStackScreenOptions();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="likes" options={{ title: t('matches.likes.title') }} />
      <Stack.Screen name="[matchId]" options={{ title: '' }} />
    </Stack>
  );
}
