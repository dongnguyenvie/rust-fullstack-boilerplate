import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

const BRAND = '#7C4DFF';

export default function MatchesLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="likes" options={{ title: t('matches.likes.title') }} />
      <Stack.Screen name="[matchId]" options={{ title: '' }} />
    </Stack>
  );
}
