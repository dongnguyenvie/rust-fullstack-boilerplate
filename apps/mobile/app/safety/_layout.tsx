import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StackRootBack } from '@/components/stack-root-back';

const BRAND = '#7444C0';

export default function SafetyLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTintColor: BRAND, headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: t('safety.center.title'), headerLeft: () => <StackRootBack /> }} />
      <Stack.Screen name="contacts" options={{ title: t('safety.contacts.title') }} />
    </Stack>
  );
}
