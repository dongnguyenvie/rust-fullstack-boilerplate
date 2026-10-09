import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StackRootBack } from '@/components/stack-root-back';
import { useThemeColors } from '@/lib/theme';


export default function SafetyLayout() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: t('safety.center.title'), headerLeft: () => <StackRootBack /> }} />
      <Stack.Screen name="contacts" options={{ title: t('safety.contacts.title') }} />
    </Stack>
  );
}
