import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '@/lib/theme';


export default function MatchesLayout() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="likes" options={{ title: t('matches.likes.title') }} />
      <Stack.Screen name="[matchId]" options={{ title: '' }} />
    </Stack>
  );
}
