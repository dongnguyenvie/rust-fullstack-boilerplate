import { Stack } from 'expo-router';
import { useThemeColors } from '@/lib/theme';
import { useTranslation } from 'react-i18next';
import { StackRootBack } from '@/components/stack-root-back';

export default function SupportLayout() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: t('support.title'), headerLeft: () => <StackRootBack /> }} />
    </Stack>
  );
}
